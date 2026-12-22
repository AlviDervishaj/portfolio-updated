'use server'

import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { buildRateLimitKey } from '#/lib/rateLimit.ts'
import { createSuccessResponse } from '#/lib/responseFactory.ts'
import { incrementPostViewCount } from '#/services/posts.ts'
import type { ApiResponse } from '#/types/api.ts'
import { resolveUserIdentifier } from './visitor'

const IncrementViewInputSchema = z.object({
	postId: z.uuid(),
})

export const incrementViewServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => IncrementViewInputSchema.parse(input))
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		const identifier = await resolveUserIdentifier()
		const key = buildRateLimitKey('view', `${data.postId}:${identifier}`)
		await incrementPostViewCount(data.postId, key)
		return createSuccessResponse(null)
	})
