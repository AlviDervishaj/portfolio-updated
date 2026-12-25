'use server'

import { and, count, desc, eq, inArray, lt, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import { DEFAULT_PAGE_SIZE } from '#/constants/pagination.ts'
import { VIEW_RATE_LIMIT_REQUESTS, VIEW_RATE_LIMIT_WINDOW_SECONDS } from '#/constants/rateLimit.ts'
import { db } from '#/db/index.ts'
import { takeLimit } from '#/db/limits.ts'
import { posts, postTags, tags } from '#/db/schema.ts'

export type PostSummary = {
	id: string
	slug: string
	title: string
	excerpt: string
	coverImageKey: string | null
	likeCount: number
	dislikeCount: number
	commentCount: number
	viewCount: number
	publishedAt: Date | null
}

export type PostDetail = typeof posts.$inferSelect

export type PostSortStrategy = 'date' | 'likes' | 'comments'

export type PostsPage = {
	items: PostSummary[]
	nextCursor: string | null
	totalCount: number
}

export const POST_SUMMARY_COLUMNS = {
	id: posts.id,
	slug: posts.slug,
	title: posts.title,
	excerpt: posts.excerpt,
	coverImageKey: posts.coverImageKey,
	likeCount: posts.likeCount,
	dislikeCount: posts.dislikeCount,
	commentCount: posts.commentCount,
	viewCount: posts.viewCount,
	publishedAt: posts.publishedAt,
} as const

function applySortStrategy(strategy: PostSortStrategy) {
	if (strategy === 'likes') return desc(posts.likeCount)
	if (strategy === 'comments') return desc(posts.commentCount)
	return desc(posts.publishedAt)
}

function buildCursorFilter(cursor: string, strategy: PostSortStrategy) {
	const separator = cursor.indexOf(':')
	const cursorId = z.uuid().parse(cursor.slice(0, separator))
	const cursorValue = cursor.slice(separator + 1)
	if (strategy === 'date') z.iso.datetime().parse(cursorValue)
	else
		z.string()
			.regex(/^\d+$/)
			.refine((value) => Number.isSafeInteger(Number(value)))
			.parse(cursorValue)

	if (strategy === 'likes') {
		const likeCount = Number(cursorValue)
		return or(
			lt(posts.likeCount, likeCount),
			and(eq(posts.likeCount, likeCount), lt(posts.id, cursorId)),
		)
	}

	if (strategy === 'comments') {
		const commentCount = Number(cursorValue)
		return or(
			lt(posts.commentCount, commentCount),
			and(eq(posts.commentCount, commentCount), lt(posts.id, cursorId)),
		)
	}

	const publishedAt = new Date(cursorValue)
	return or(
		lt(posts.publishedAt, publishedAt),
		and(eq(posts.publishedAt, publishedAt), lt(posts.id, cursorId)),
	)
}

function buildNextCursor(item: PostSummary, strategy: PostSortStrategy): string {
	if (strategy === 'likes') return `${item.id}:${item.likeCount}`
	if (strategy === 'comments') return `${item.id}:${item.commentCount}`
	return `${item.id}:${item.publishedAt?.toISOString() ?? ''}`
}

export async function getPublishedPostsPage(
	strategy: PostSortStrategy = 'date',
	cursor?: string,
	limit: number = DEFAULT_PAGE_SIZE,
	tagSlug?: string,
): Promise<PostsPage> {
	const published = and(
		eq(posts.status, 'published'),
		tagSlug === undefined
			? undefined
			: inArray(
					posts.id,
					db
						.select({ id: postTags.postId })
						.from(postTags)
						.innerJoin(tags, eq(tags.id, postTags.tagId))
						.where(eq(tags.slug, tagSlug)),
				),
	)
	const cursorFilter = cursor ? buildCursorFilter(cursor, strategy) : undefined

	// A window count covers the first page (including RSS). Later cursors
	// filter rows before the window, so keep the full filtered count separate.
	const [rows, counts] = await Promise.all([
		db
			.select({
				...POST_SUMMARY_COLUMNS,
				pageTotal: cursor ? sql<number>`0` : sql<number>`count(*) over ()`.mapWith(Number),
			})
			.from(posts)
			.where(and(published, cursorFilter))
			.orderBy(applySortStrategy(strategy), desc(posts.id))
			.limit(limit + 1),
		cursor ? db.select({ total: count() }).from(posts).where(published) : [],
	])
	const totalCount = counts[0]?.total ?? rows[0]?.pageTotal ?? 0
	const hasNextPage = rows.length > limit
	const items = rows.slice(0, limit).map(({ pageTotal: _total, ...post }) => post)
	const nextCursor =
		hasNextPage && items.length > 0 ? buildNextCursor(items[items.length - 1], strategy) : null

	return { items, nextCursor, totalCount }
}

export async function getAllPosts(): Promise<PostDetail[]> {
	return db.select().from(posts).orderBy(desc(posts.updatedAt), desc(posts.id))
}

export async function getPostBySlug(slug: string): Promise<PostDetail | null> {
	const [row] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1)
	return row ?? null
}

export async function getPublishedPostBySlug(slug: string): Promise<PostDetail | null> {
	const [row] = await db.select().from(posts).where(eq(posts.slug, slug)).limit(1)
	if (!row || row.status !== 'published') return null
	return row
}

export async function getAllPublishedSlugs(): Promise<string[]> {
	const rows = await db
		.select({ slug: posts.slug })
		.from(posts)
		.where(eq(posts.status, 'published'))
	return rows.map((r) => r.slug)
}

export async function incrementPostViewCount(postId: string, key: string): Promise<void> {
	// Materialize once, even if the post update waits for a concurrent writer.
	await db.execute(sql`with permitted as materialized (
 select ${takeLimit(key, VIEW_RATE_LIMIT_REQUESTS, VIEW_RATE_LIMIT_WINDOW_SECONDS)} as ok
 where exists (select from posts where id=${postId} and status='published')
 ) update posts set view_count=view_count+1 where id=${postId} and status='published'
 and (select ok from permitted)`)
}

export async function createPost(data: typeof posts.$inferInsert): Promise<PostDetail> {
	const [row] = await db
		.insert(posts)
		.values(data)
		.onConflictDoNothing({ target: posts.slug })
		.returning()
	if (!row) {
		const existing = await getPostBySlug(data.slug)
		if (
			existing &&
			existing.status === 'draft' &&
			existing.title === data.title &&
			existing.content === data.content &&
			existing.excerpt === data.excerpt &&
			existing.coverImageKey === (data.coverImageKey ?? null)
		)
			return existing
		throw new Error('Post slug already in use')
	}
	return row
}

async function findPost(postId: string) {
	const [post] = await db.select().from(posts).where(eq(posts.id, postId)).limit(1)
	return post ?? null
}
export async function updatePost(
	postId: string,
	data: Partial<Pick<PostDetail, 'slug' | 'title' | 'excerpt' | 'content' | 'coverImageKey'>>,
): Promise<PostDetail | null> {
	const [row] = await db
		.update(posts)
		.set({ ...data, updatedAt: new Date() })
		.where(
			and(
				eq(posts.id, postId),
				or(
					...(Object.keys(data) as (keyof typeof data)[])
						.filter((k) => data[k] !== undefined)
						.map((k) => sql`${posts[k]} is distinct from ${data[k]}`),
					sql`false`,
				),
			),
		)
		.returning()
	return row ?? findPost(postId)
}

export async function publishPost(postId: string): Promise<PostDetail | null> {
	const [row] = await db
		.update(posts)
		.set({
			status: 'published',
			publishedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(and(eq(posts.id, postId), eq(posts.status, 'draft')))
		.returning()
	if (row) return row
	const current = await findPost(postId)
	return current?.status === 'published' ? current : null
}

export async function unpublishPost(postId: string): Promise<PostDetail | null> {
	const [row] = await db
		.update(posts)
		.set({ status: 'draft', updatedAt: new Date() })
		.where(and(eq(posts.id, postId), eq(posts.status, 'published')))
		.returning()
	if (row) return row
	const current = await findPost(postId)
	return current?.status === 'draft' ? current : null
}
