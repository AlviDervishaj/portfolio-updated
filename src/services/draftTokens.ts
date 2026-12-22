'use server'

import { eq } from 'drizzle-orm'
import { db } from '#/db/index.ts'
import type { DraftToken } from '#/db/schema.ts'
import { draftTokens, posts } from '#/db/schema.ts'
import type { PostDetail } from '#/services/posts.ts'

export async function getOrCreateDraftToken(postId: string): Promise<DraftToken> {
	const [row] = await db
		.insert(draftTokens)
		.values({ postId, token: crypto.randomUUID() })
		.onConflictDoNothing({ target: draftTokens.postId })
		.returning()
	if (row) return row
	const existing = await getDraftTokenForPost(postId)
	if (!existing) throw new Error('Preview link revoked')
	return existing
}

export async function revokeDraftToken(postId: string): Promise<void> {
	await db.delete(draftTokens).where(eq(draftTokens.postId, postId))
}

export async function getDraftTokenForPost(postId: string): Promise<DraftToken | null> {
	const [row] = await db.select().from(draftTokens).where(eq(draftTokens.postId, postId)).limit(1)
	return row ?? null
}

export async function getPostByDraftToken(token: string): Promise<PostDetail | null> {
	const [row] = await db
		.select({ post: posts })
		.from(draftTokens)
		.innerJoin(posts, eq(draftTokens.postId, posts.id))
		.where(eq(draftTokens.token, token))
		.limit(1)
	return row?.post ?? null
}
