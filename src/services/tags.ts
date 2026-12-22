'use server'

import { and, asc, eq, ne, notInArray } from 'drizzle-orm'

import { db } from '#/db/index.ts'
import type { Tag } from '#/db/schema.ts'
import { posts, postTags, tags } from '#/db/schema.ts'

export type { Tag }

export async function getAllTags(): Promise<Tag[]> {
	return db.select().from(tags).orderBy(asc(tags.name))
}

export async function getTagBySlug(slug: string): Promise<Tag | null> {
	const [row] = await db.select().from(tags).where(eq(tags.slug, slug)).limit(1)
	return row ?? null
}

export async function createTag(name: string, slug: string): Promise<Tag> {
	const [row] = await db
		.insert(tags)
		.values({ name, slug })
		.onConflictDoUpdate({
			target: tags.slug,
			setWhere: ne(tags.name, name),
			set: { name, updatedAt: new Date() },
		})
		.returning()
	if (row) return row
	const existing = await getTagBySlug(slug)
	if (!existing) throw new Error('Tag no longer exists')
	return existing
}

export async function deleteTag(tagId: string): Promise<void> {
	await db.delete(tags).where(eq(tags.id, tagId))
}

export async function getTagsForPost(postId: string): Promise<Tag[]> {
	const rows = await db
		.select({ tag: tags })
		.from(postTags)
		.innerJoin(tags, eq(postTags.tagId, tags.id))
		.where(eq(postTags.postId, postId))
		.orderBy(asc(tags.name))
	return rows.map((r) => r.tag)
}

export async function setTagsForPost(postId: string, tagIds: string[]): Promise<void> {
	const ids = [...new Set(tagIds)]
	await db.transaction(async (tx) => {
		await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).for('update')
		await tx
			.delete(postTags)
			.where(
				and(eq(postTags.postId, postId), ids.length ? notInArray(postTags.tagId, ids) : undefined),
			)
		if (ids.length)
			await tx
				.insert(postTags)
				.values(ids.map((tagId) => ({ postId, tagId })))
				.onConflictDoNothing()
	})
}
