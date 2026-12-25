// @vitest-environment node

import { once } from 'node:events'
import { createServer, get } from 'node:http'
import { afterAll, beforeAll, expect, it } from 'vitest'
import { dashboardRelay } from './authTunnel'

const requests: string[] = []
const upstream = createServer((req, res) => {
	requests.push(req.url ?? '')
	if (req.headers.cookie || req.headers.authorization !== 'Bearer fixture')
		return res.writeHead(401).end('private')
	res.end('{"valid":true}')
})
async function listen(server: ReturnType<typeof createServer>) {
	server.listen(0, '127.0.0.1')
	await once(server, 'listening')
	const addr = server.address()
	if (!addr || typeof addr === 'string') throw Error('Missing test port')
	return `http://127.0.0.1:${addr.port}`
}
let relay: ReturnType<typeof createServer>
let url: string
beforeAll(async () => {
	relay = createServer(dashboardRelay(await listen(upstream)))
	url = await listen(relay)
})
afterAll(() => {
	relay.close()
	upstream.close()
	upstream.closeAllConnections()
})
function request(
	path: string,
	authorization = 'Bearer fixture',
	host = 'auth-dev.shunger.dev',
	method = 'GET',
) {
	return new Promise((resolve, reject) => {
		get(url + path, { method, headers: { host, authorization, cookie: 'private=1' } }, (res) => {
			let body = ''
			res.on('data', (chunk) => {
				body += chunk
			})
			res.on('end', () => resolve([res.statusCode, body]))
		}).on('error', reject)
	})
}
it('blocks unrelated paths, missing credentials, mutations and unexpected hosts before forwarding', async () => {
	for (const path of [
		'/',
		'/@vite/client',
		'/api/auth/get-session',
		'/api/auth/dash/execute-adapter',
		'/api/auth/dash/export-users',
	]) {
		expect(await request(path)).toEqual([404, ''])
	}
	const path = '/api/auth/dash/config'
	expect(await request(path, '')).toEqual([401, ''])
	expect(await request(path, 'Bearer fixture', 'localhost')).toEqual([404, ''])
	expect(await request(path, 'Bearer fixture', 'auth-dev.shunger.dev', 'POST')).toEqual([404, ''])
	expect(requests).toHaveLength(0)
})
it('keeps dashboard queries and authorization, drops cookies and hides upstream errors', async () => {
	const path = '/api/auth/dash/list-users?limit=3'
	expect(await request(path)).toEqual([200, '{"valid":true}'])
	expect(requests.at(-1)).toBe(path)
	expect(await request(path, 'Bearer invalid')).toEqual([401, '{}'])
})
