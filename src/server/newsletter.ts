'use server'

import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { z } from 'zod'
import {
	ERROR_CODE_FORBIDDEN,
	ERROR_CODE_NOT_FOUND,
	ERROR_CODE_RATE_LIMITED,
} from '#/constants/errorCodes.ts'
import {
	NEWSLETTER_RATE_LIMIT_REQUESTS,
	NEWSLETTER_RATE_LIMIT_WINDOW_SECONDS,
} from '#/constants/rateLimit.ts'
import { clientIP } from '#/lib/abuse.server'
import { buildRateLimitKey, checkRateLimit } from '#/lib/rateLimit.ts'
import { createErrorResponse, createSuccessResponse } from '#/lib/responseFactory.ts'
import { verifyChallenge } from '#/lib/turnstile.server'
import {
	confirmNewsletterSubscription,
	subscribeToNewsletter,
	unsubscribeFromNewsletter,
} from '#/services/newsletter.ts'
import type { ApiResponse } from '#/types/api.ts'
import { verifiedUser } from './visitor'

export const subscribeNewsletterServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) =>
		z
			.object({
				token: z.string().max(2048).optional(),
				email: z.email(),
				account: z.boolean().optional(),
			})
			.parse(input),
	)
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		if (!(await verifyChallenge('newsletter', data.token)))
			return createErrorResponse('Security check failed. Please try again.', ERROR_CODE_FORBIDDEN)
		const ip = clientIP(getRequestHeaders())
		const key = buildRateLimitKey('newsletter', ip)
		const rateLimit = await checkRateLimit(
			key,
			NEWSLETTER_RATE_LIMIT_REQUESTS,
			NEWSLETTER_RATE_LIMIT_WINDOW_SECONDS,
		)

		if (!rateLimit.success) {
			return createErrorResponse('Too many requests.', ERROR_CODE_RATE_LIMITED)
		}

		if (data.account) {
			const user = await verifiedUser()
			if (!user || user.email !== data.email)
				return createErrorResponse('Refresh your account.', ERROR_CODE_FORBIDDEN)
			await subscribeToNewsletter(user.email)
		} else await subscribeToNewsletter(data.email)

		return createSuccessResponse(null)
	})

export const confirmNewsletterServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => z.object({ token: z.uuid() }).parse(input))
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		const confirmed = await confirmNewsletterSubscription(data.token)
		if (!confirmed) {
			return createErrorResponse('Invalid or expired token.', ERROR_CODE_NOT_FOUND)
		}

		return createSuccessResponse(null)
	})

export const unsubscribeNewsletterServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => z.object({ token: z.uuid() }).parse(input))
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		if (!(await unsubscribeFromNewsletter(data.token)))
			return createErrorResponse('Invalid or expired token.', ERROR_CODE_NOT_FOUND)
		return createSuccessResponse(null)
	})
