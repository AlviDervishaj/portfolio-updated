'use server'

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ERROR_CODE_FORBIDDEN } from '#/constants/errorCodes.ts'
import type { Tag } from '#/db/schema.ts'
import { createErrorResponse, createSuccessResponse } from '#/lib/responseFactory.ts'
import { requireAdmin } from '#/server/adminAuth.ts'
import { getPublishedPostsPage, type PostsPage } from '#/services/posts.ts'
import {
	createTag,
	deleteTag,
	getAllTags,
	getTagsForPost,
	setTagsForPost,
} from '#/services/tags.ts'
import type { ApiResponse } from '#/types/api.ts'

export const getTagsServerFn = createServerFn({ method: 'GET' }).handler(
	async (): Promise<ApiResponse<Tag[]>> => {
		const allTags = await getAllTags()
		return createSuccessResponse(allTags)
	},
)

export const getTagsForPostServerFn = createServerFn({ method: 'GET' })
	.validator((input: unknown) => z.object({ postId: z.uuid() }).parse(input))
	.handler(async ({ data }): Promise<ApiResponse<Tag[]>> => {
		const postTags = await getTagsForPost(data.postId)
		return createSuccessResponse(postTags)
	})

export const getPostsByTagServerFn = createServerFn({ method: 'GET' })
	.validator((input: unknown) =>
		z
			.object({
				tagSlug: z.string().min(1),
				cursor: z.string().optional(),
				strategy: z.enum(['date', 'likes', 'comments']).optional(),
			})
			.parse(input),
	)
	.handler(async ({ data }): Promise<PostsPage> => {
		return getPublishedPostsPage(data.strategy, data.cursor, undefined, data.tagSlug)
	})

export const adminCreateTagServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) =>
		z
			.object({
				name: z.string().min(1).max(50),
				slug: z.string().min(1).max(50),
			})
			.parse(input),
	)
	.handler(async ({ data }): Promise<ApiResponse<Tag>> => {
		const isAdmin = await requireAdmin()
		if (!isAdmin) return createErrorResponse('Forbidden', ERROR_CODE_FORBIDDEN)
		const tag = await createTag(data.name, data.slug)
		return createSuccessResponse(tag)
	})

export const adminDeleteTagServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => z.object({ tagId: z.uuid() }).parse(input))
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		const isAdmin = await requireAdmin()
		if (!isAdmin) return createErrorResponse('Forbidden', ERROR_CODE_FORBIDDEN)
		await deleteTag(data.tagId)
		return createSuccessResponse(null)
	})

export const adminSetTagsForPostServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) =>
		z
			.object({
				postId: z.uuid(),
				tagIds: z.array(z.uuid()),
			})
			.parse(input),
	)
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		const isAdmin = await requireAdmin()
		if (!isAdmin) return createErrorResponse('Forbidden', ERROR_CODE_FORBIDDEN)
		await setTagsForPost(data.postId, data.tagIds)
		return createSuccessResponse(null)
	})
