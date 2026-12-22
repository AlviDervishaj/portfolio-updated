// @vitest-environment node
import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { incrementPostViewCount } from '#/services/posts.ts'
import { contactLimits, reserve } from './abuse.server'
import { buildRateLimitKey, checkRateLimit } from './rateLimit'

const { pool, schema, url } = await vi.hoisted(async () => {
	const { Pool } = await import('pg')
	const schema = `limits_${crypto.randomUUID().replaceAll('-', '')}`
	const url = process.env.COMMENTS_TEST_DATABASE_URL
	return {
		schema,
		url,
		pool: new Pool({ connectionString: url, options: `-c search_path=${schema}` }),
	}
})
vi.mock('#/env.ts', () => ({ env: { BETTER_AUTH_SECRET: 'local-test' } }))
vi.mock('#/db/index.ts', async () => {
	const { drizzle } = await import('drizzle-orm/node-postgres')
	return { db: drizzle(pool) }
})

const migrate = async () => pool.query(await readFile('drizzle/0001_postgres_limits.sql', 'utf8'))
const parallel = <T>(n: number, fn: (i: number) => Promise<T>) =>
	Promise.all(Array.from({ length: n }, (_, i) => fn(i)))
let created = false
describe.skipIf(!url)('PostgreSQL limits', () => {
	beforeAll(async () => {
		const target = new URL(url ?? '')
		if (
			!['localhost', '127.0.0.1'].includes(target.hostname) ||
			target.pathname !== '/portfolio_test'
		)
			throw Error('Use disposable local portfolio_test')
		await pool.query(`create schema ${schema}`)
		created = true
		await pool.query(
			(await readFile('drizzle/0000_odd_vin_gonzales.sql', 'utf8')).replaceAll(
				'"public".',
				`"${schema}".`,
			),
		)
		await migrate()
	})
	afterAll(async () => {
		if (created) await pool.query(`drop schema ${schema} cascade`)
		await pool.end()
	})
	beforeEach(async () => {
		await pool.query('truncate rate_limits,rate_limit_events')
	})
	it('caps concurrent fixed windows, survives migration replay and resets on expiry', async () => {
		const key = buildRateLimitKey('comment', 'reader')
		expect(key).not.toContain('reader')
		const take = () => checkRateLimit(key, 5, 60)
		expect((await parallel(30, take)).filter((r) => r.success)).toHaveLength(5)
		await migrate()
		expect((await take()).success).toBe(false)
		await pool.query('update rate_limits set expires_at=now()')
		expect((await take()).success).toBe(true)
	})
	it('charges a batch only if every window admits it, in either lock order', async () => {
		const a = ['a', 3, 3600] as const,
			b = ['b', 20, 3600] as const
		const attempts = await parallel(30, (i) => reserve(i % 2 ? [a, b] : [b, a]))
		const ok = attempts.filter((r) => r.allowed)
		expect(ok).toHaveLength(3)
		expect((await pool.query('select * from rate_limit_events')).rows).toHaveLength(6)
		await ok[0].release()
		await ok[0].release()
		expect((await reserve([a, b])).allowed).toBe(true)
		expect((await reserve([a, b])).denied).toBe(1)
	})
	it('keeps duplicate, request, sender and IP limits independent', async () => {
		const submit = (ip: string, email: string, msg: string, id = crypto.randomUUID()) =>
			reserve(contactLimits(ip, email, 'Test', msg, id))
		const id = crypto.randomUUID(),
			email = 'a@example.org'
		expect((await submit('ip', email, 'one two', id)).allowed).toBe(true)
		expect((await submit('ip', email.toUpperCase(), 'one  two')).denied).toBe(1)
		await pool.query("update rate_limit_events set expires_at=now() where key like 'duplicate:%'")
		expect((await submit('ip', email, 'one two', id)).denied).toBe(6)
		expect((await submit('ip', email, 'one two')).allowed).toBe(true)
		expect((await submit('ip', email, 'three')).allowed).toBe(true)
		expect((await submit('ip', 'b@example.org', 'four')).denied).toBe(2)
		expect((await submit('other', email, 'five')).denied).toBe(3)
	})
	it('suppresses duplicate reservation tokens and expires individual events', async () => {
		const token = crypto.randomUUID()
		const attempt = async () =>
			(
				await pool.query('select reserve_rate_limits($1,$2) as denied', [
					JSON.stringify([['test', 2, 60]]),
					token,
				])
			).rows[0].denied
		expect(await attempt()).toBe(0)
		expect(await attempt()).toBe(1)
		expect((await reserve([['test', 2, 60]])).allowed).toBe(true)
		await pool.query('update rate_limit_events set expires_at=now() where reservation=$1', [token])
		expect((await reserve([['test', 2, 60]])).allowed).toBe(true)
		expect((await reserve([['test', 2, 60]])).allowed).toBe(false)
	})
	it('prunes expired entries under traffic without deleting live limits', async () => {
		await pool.query(
			"insert into rate_limits values ('expired',1,now()),('live',1,now()+interval '1 hour')",
		)
		await pool.query(
			"insert into rate_limit_events values ('expired',gen_random_uuid(),now()),('live',gen_random_uuid(),now()+interval '1 hour')",
		)
		await pool.query('select setseed(0.5)')
		await pool.query('select prune_rate_limits() from generate_series(1,500)')
		for (const table of ['rate_limits', 'rate_limit_events']) {
			expect((await pool.query(`select key from ${table}`)).rows).toEqual([{ key: 'live' }])
		}
	})
	it('reserves the last ten daily sends for recovery', async () => {
		const send = (max: number) => reserve([['mail-day', max, 86400]])
		expect((await parallel(90, () => send(80))).filter((x) => x.allowed)).toHaveLength(80)
		expect((await parallel(20, () => send(90))).filter((x) => x.allowed)).toHaveLength(10)
	})
	it('counts one view on concurrent retries and rolls back a failed count', async () => {
		const id = crypto.randomUUID()
		await pool.query(
			"insert into posts(id,slug,title,excerpt,content,status) values($1,'test','Test','Test','Test','published')",
			[id],
		)
		const view = () => incrementPostViewCount(id, 'view')
		await pool.query('alter table posts add constraint no_views check(view_count=0)')
		await expect(view()).rejects.toThrow()
		await pool.query('alter table posts drop constraint no_views')
		await parallel(20, view)
		expect((await pool.query('select view_count from posts')).rows[0].view_count).toBe(1)
	})
})
