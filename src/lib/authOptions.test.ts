// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { dash } from '@better-auth/infra'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { drizzle } from 'drizzle-orm/node-postgres'
import pg from 'pg'
import { expect, it, vi } from 'vitest'
import * as schema from '../db/schema'
import { authOptions } from './authOptions.server'

const production = authOptions({ NODE_ENV: 'production', VERCEL: '1' })
it('trusts only Vercel forwarding on Vercel and labels DEV separately', () => {
	const dev = authOptions({ NODE_ENV: 'development' })
	expect(dev.appName).toBe('Shunger DEV')
	expect(dev.advanced.ipAddress.ipAddressHeaders).toEqual([])
	expect(production.appName).toBe('Shunger')
	expect(production.advanced.ipAddress.ipAddressHeaders).toEqual(['x-vercel-forwarded-for'])
})

const url = process.env.COMMENTS_TEST_DATABASE_URL
it.skipIf(!url)(
	'reads the signed-in user and session in one SELECT and records the edge IP',
	async () => {
		const target = new URL(url ?? '')
		if (
			!['127.0.0.1', 'localhost'].includes(target.hostname) ||
			target.pathname !== '/portfolio_test'
		)
			throw Error('Expected local portfolio_test database')
		const ns = `auth_${crypto.randomUUID().replaceAll('-', '')}`
		const pool = new pg.Pool({ connectionString: url, options: `-c search_path=${ns}` })
		const sql: string[] = []
		const db = drizzle(pool, {
			schema,
			logger: {
				logQuery(q) {
					sql.push(q)
				},
			},
		})
		vi.stubGlobal('fetch', async () => new Response('{}', { status: 200 }))
		try {
			await pool.query(`create schema ${ns}`)
			await pool.query(
				(await readFile('drizzle/0000_odd_vin_gonzales.sql', 'utf8')).replaceAll(
					'"public".',
					`"${ns}".`,
				),
			)
			const auth = betterAuth({
				...production,
				emailAndPassword: { enabled: true },
				baseURL: 'http://localhost:3000',
				secret: 'only-for-this-isolated-integration-test-123',
				database: drizzleAdapter(db, { provider: 'pg', schema }),
				plugins: [dash({ apiKey: 'test-only' })],
			})
			const body = { email: 'db@example.com', password: 'test-password-123', name: 'Fixture' }
			await auth.api.signUpEmail({ body })
			const login = await auth.api.signInEmail({
				body,
				returnHeaders: true,
				headers: new Headers({
					'x-vercel-forwarded-for': '203.0.113.21',
					'x-forwarded-for': '198.51.100.2',
				}),
			})
			const cookie = login.headers
				.getSetCookie()
				.map((x) => x.split(';')[0])
				.join('; ')
			sql.length = 0
			const result = await auth.api.getSession({ headers: new Headers({ cookie }) })
			expect(sql.filter((x) => /^select/i.test(x))).toHaveLength(1)
			expect(result?.user.email).toBe(body.email)
			expect(result?.session.ipAddress).toBe('203.0.113.21')
		} finally {
			vi.unstubAllGlobals()
			try {
				await pool.query(`drop schema if exists ${ns} cascade`)
			} finally {
				await pool.end()
			}
		}
	},
)
