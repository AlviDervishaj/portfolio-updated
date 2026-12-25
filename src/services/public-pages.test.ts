// @vitest-environment node
import { PgDialect } from 'drizzle-orm/pg-core'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { select, results, filters, orders } = vi.hoisted(() => ({
	select: vi.fn(),
	results: [] as unknown[][],
	filters: [] as unknown[],
	orders: [] as unknown[][],
}))
vi.mock('#/db/index.ts', () => ({ db: { select } }))

import { getCommentsForPost } from './comments.ts'
import { getPublishedPostsPage } from './posts.ts'

beforeEach(() => {
	results.length = 0
	filters.length = 0
	orders.length = 0
	select.mockReset().mockImplementation(() => {
		const rows = results.shift() ?? []
		const query = Object.assign(Promise.resolve(rows), {
			from: () => query,
			where: (filter: unknown) => {
				filters.push(filter)
				return query
			},
			orderBy: (...order: unknown[]) => {
				orders.push(order)
				return query
			},
			limit: () => Promise.resolve(rows),
		})
		return query
	})
})

describe('public comment privacy', () => {
	it('redacts deleted parents and replies while preserving live replies and tombstones', async () => {
		const parent = {
			id: 'parent',
			content: 'deleted parent secret',
			deletedAt: new Date(),
			createdAt: new Date(),
		}
		results.push(
			[parent],
			[
				{
					id: 'deleted',
					parentId: 'parent',
					content: 'deleted reply secret',
					deletedAt: new Date(),
				},
				{ id: 'live', parentId: 'parent', content: 'Visible reply', deletedAt: null },
			],
		)
		const page = await getCommentsForPost('post')
		expect(page.items[0].content).toBe('')
		expect(page.items[0].deletedAt).toBe(parent.deletedAt)
		expect(page.items[0].replies.map((reply) => reply.content)).toEqual(['', 'Visible reply'])
		expect(JSON.stringify(page)).not.toContain('secret')
	})
})

describe('blog cursors', () => {
	const id = '00000000-0000-4000-8000-000000000001'
	const date = '2026-10-10T09:12:34.567Z'
	const dialect = new PgDialect()
	it('round-trips complete timestamps and uses the ID tie-breaker on later pages', async () => {
		const item = { id, publishedAt: new Date(date) }
		results.push([
			{ ...item, pageTotal: 3 },
			{ ...item, pageTotal: 3, id: '00000000-0000-4000-8000-000000000002' },
		])
		const first = await getPublishedPostsPage('date', undefined, 1)
		expect(select).toHaveBeenCalledTimes(1)
		expect(first.totalCount).toBe(3)
		expect(first.items).toEqual([item])
		expect(first.nextCursor).toBe(`${id}:${date}`)
		for (let page = 0; page < 2; page++) {
			results.push([], [{ total: 3 }])
			await getPublishedPostsPage('date', first.nextCursor ?? undefined, 1)
			const query = dialect.sqlToQuery(
				filters[filters.length - 2] as Parameters<typeof dialect.sqlToQuery>[0],
			)
			expect(query.params).toEqual(['published', date, date, id])
			expect(query.sql).toContain('"posts"."id" <')
			const order = orders[orders.length - 1].map(
				(value) => dialect.sqlToQuery(value as Parameters<typeof dialect.sqlToQuery>[0]).sql,
			)
			expect(order).toEqual(['"posts"."published_at" desc', '"posts"."id" desc'])
		}
	})
	it.each([
		'missing-delimiter',
		`${id}:2026-10-10T09`,
		`${id}:invalid`,
		`bad:${date}`,
	])('rejects malformed date cursor %s before querying', async (cursor) => {
		await expect(getPublishedPostsPage('date', cursor)).rejects.toThrow()
		expect(select).not.toHaveBeenCalled()
	})
	it.each(['likes', 'comments'] as const)('validates complete %s counts', async (strategy) => {
		await expect(getPublishedPostsPage(strategy, `${id}:2junk`)).rejects.toThrow()
		results.push([], [{ total: 0 }])
		await getPublishedPostsPage(strategy, `${id}:2`)
		const query = dialect.sqlToQuery(filters[0] as Parameters<typeof dialect.sqlToQuery>[0])
		expect(query.params).toEqual(['published', 2, 2, id])
	})
})
