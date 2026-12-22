'use server'

import { and, eq, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'

import { db } from '#/db/index.ts'
import { posts, reactions } from '#/db/schema.ts'

export type ReactionState = {
	liked: boolean
	disliked: boolean
	likeCount: number
	dislikeCount: number
}

export async function getReactionState(
	postId: string,
	userIdentifier: string,
): Promise<ReactionState> {
	const [row] = await db
		.select({ likeCount: posts.likeCount, dislikeCount: posts.dislikeCount, type: reactions.type })
		.from(posts)
		.leftJoin(
			reactions,
			and(
				eq(reactions.postId, posts.id),
				eq(reactions.userIdentifier, userIdentifier),
				isNull(reactions.deletedAt),
			),
		)
		.where(eq(posts.id, postId))
		.limit(1)
	return {
		liked: row?.type === 'like',
		disliked: row?.type === 'dislike',
		likeCount: row?.likeCount ?? 0,
		dislikeCount: row?.dislikeCount ?? 0,
	}
}

export async function setReaction(
	postId: string,
	userIdentifier: string,
	type: 'like' | 'dislike' | null,
) {
	await db.transaction(async (tx) => {
		await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).for('update')
		const now = new Date()
		const changed = type
			? await tx
					.insert(reactions)
					.values({ postId, userIdentifier, type })
					.onConflictDoUpdate({
						target: [reactions.postId, reactions.userIdentifier],
						set: { type, deletedAt: null, updatedAt: now },
						setWhere: or(ne(reactions.type, type), isNotNull(reactions.deletedAt)),
					})
					.returning({ id: reactions.id })
			: await tx
					.update(reactions)
					.set({ deletedAt: now, updatedAt: now })
					.where(
						and(
							eq(reactions.postId, postId),
							eq(reactions.userIdentifier, userIdentifier),
							isNull(reactions.deletedAt),
						),
					)
					.returning({ id: reactions.id })
		if (!changed.length) return
		await tx
			.update(posts)
			.set({
				likeCount: sql<number>`(select count(*) from reactions where post_id = ${postId} and type = 'like' and deleted_at is null)`,
				dislikeCount: sql<number>`(select count(*) from reactions where post_id = ${postId} and type = 'dislike' and deleted_at is null)`,
			})
			.where(eq(posts.id, postId))
	})
}
