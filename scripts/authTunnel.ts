import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createServer, type RequestListener } from 'node:http'
import { homedir } from 'node:os'
import { join } from 'node:path'
import type { Plugin } from 'vite'

const hostname = 'auth-dev.shunger.dev'
const allowed =
	/^\/api\/auth\/dash\/(validate|config|list-users|user-stats|user-graph-data|user-retention-data)$/

// Never expose Vite, browser cookies, or dashboard mutations through the tunnel.
export function dashboardRelay(
	origin: string,
	report?: (path: string, status: number) => void,
): RequestListener {
	return async (req, res) => {
		res.setHeader('Cache-Control', 'no-store')
		const path = req.url?.split('?')[0] ?? ''
		if (req.headers.host !== hostname || req.method !== 'GET' || !allowed.test(path)) {
			res.writeHead(404).end()
			return
		}
		const authorization = req.headers.authorization
		if (!authorization?.startsWith('Bearer ')) {
			res.writeHead(401).end()
			return
		}
		try {
			// Better Auth verifies the signed JWT and its project binding.
			const upstream = await fetch(origin + req.url, {
				headers: { authorization },
				redirect: 'error',
				signal: AbortSignal.timeout(12000),
			})
			report?.(path, upstream.status)
			const body = upstream.ok ? await upstream.text() : '{}'
			res.writeHead(upstream.status, { 'Content-Type': 'application/json' }).end(body)
		} catch {
			res.writeHead(502).end()
		}
	}
}

export function authTunnel(id: string): Plugin {
	return {
		name: 'local-auth-dashboard',
		apply: 'serve',
		configureServer(vite) {
			const http = vite.httpServer
			if (!http || !id || vite.config.mode !== 'development') return
			const credentials = join(homedir(), '.cloudflared', `${id}.json`)
			if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) || !existsSync(credentials)) {
				throw new Error('Invalid AUTH_DEV_TUNNEL_ID or missing local tunnel credentials')
			}
			http.once('listening', () => {
				const address = http.address()
				if (!address || typeof address === 'string') return
				const host = address.address === '::1' ? '[::1]' : '127.0.0.1'
				const relay = createServer(
					dashboardRelay(`http://${host}:${address.port}`, (path, status) =>
						vite.config.logger.info(`[auth-dev] ${path} ${status}`),
					),
				)
				let child: ReturnType<typeof spawn> | undefined
				const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'] as const
				function shutdown() {
					stop()
					void vite.close().finally(() => process.exit(0))
				}
				const stop = () => {
					for (const signal of signals) process.off(signal, shutdown)
					process.off('exit', stop)
					http.off('close', stop)
					relay.close()
					relay.closeAllConnections()
					child?.kill('SIGTERM')
				}
				http.once('close', stop)
				process.once('exit', stop)
				for (const signal of signals) process.once(signal, shutdown)
				relay.on('error', () => vite.config.logger.error('Auth dashboard relay unavailable'))
				relay.listen(0, '127.0.0.1', () => {
					const local = relay.address()
					if (!local || typeof local === 'string') return
					const bin = join(homedir(), '.local/bin/cloudflared')
					child = spawn(
						existsSync(bin) ? bin : 'cloudflared',
						[
							'tunnel',
							'--no-autoupdate',
							'--grace-period',
							'3s',
							'run',
							'--credentials-file',
							credentials,
							'--url',
							`http://127.0.0.1:${local.port}`,
							id,
						],
						{
							stdio: ['ignore', 'ignore', 'inherit'],
							env: { HOME: homedir(), PATH: process.env.PATH },
						},
					)
					child.on('error', () => vite.config.logger.error('Could not start cloudflared'))
					child.on('close', () => {
						if (relay.listening) vite.config.logger.warn('Auth dashboard tunnel stopped')
						child = undefined
						stop()
					})
				})
			})
		},
	}
}
