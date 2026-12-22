'use server'

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ERROR_CODE_FORBIDDEN, ERROR_CODE_RATE_LIMITED } from '#/constants/errorCodes.ts'
import {
	REACTION_RATE_LIMIT_REQUESTS,
	REACTION_RATE_LIMIT_WINDOW_SECONDS,
} from '#/constants/rateLimit.ts'
import { buildRateLimitKey, checkRateLimit } from '#/lib/rateLimit.ts'
import { createErrorResponse, createSuccessResponse } from '#/lib/responseFactory.ts'
import type { ReactionState } from '#/services/reactions.ts'
import { getReactionState, setReaction } from '#/services/reactions.ts'
import type { ApiResponse } from '#/types/api.ts'
import { verifiedUser } from './visitor'

const GetReactionInputSchema = z.object({
	postId: z.uuid(),
})

const UpsertReactionInputSchema = z.object({
	postId: z.uuid(),
	type: z.enum(['like', 'dislike']),
})

async function reactionState(
	postId: string,
	change?: 'like' | 'dislike' | null,
): Promise<ApiResponse<ReactionState>> {
	const user = await verifiedUser()
	if (!user)
		return createErrorResponse('Sign in and verify your email to react.', ERROR_CODE_FORBIDDEN)
	const identifier = `user:${user.id}`
	if (change !== undefined) {
		const limit = await checkRateLimit(
			buildRateLimitKey('reaction', identifier),
			REACTION_RATE_LIMIT_REQUESTS,
			REACTION_RATE_LIMIT_WINDOW_SECONDS,
		)
		if (!limit.success)
			return createErrorResponse('Too many reactions. Please slow down.', ERROR_CODE_RATE_LIMITED)
		await setReaction(postId, identifier, change)
	}
	return createSuccessResponse(await getReactionState(postId, identifier))
}

export const getReactionStateServerFn = createServerFn({ method: 'GET' })
	.validator((input: unknown) => GetReactionInputSchema.parse(input))
	.handler(({ data }) => reactionState(data.postId))
export const upsertReactionServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => UpsertReactionInputSchema.parse(input))
	.handler(({ data }) => reactionState(data.postId, data.type))
export const removeReactionServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => GetReactionInputSchema.parse(input))
	.handler(({ data }) => reactionState(data.postId, null))
