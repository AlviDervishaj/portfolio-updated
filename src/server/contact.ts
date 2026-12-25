'use server'

import { createServerFn } from '@tanstack/react-start'
import { getRequestHeaders } from '@tanstack/react-start/server'
import { createElement } from 'react'
import { z } from 'zod'
import {
	MAX_CONTACT_MESSAGE_LENGTH,
	MAX_CONTACT_NAME_LENGTH,
	MAX_CONTACT_SUBJECT_LENGTH,
} from '#/constants/content.ts'
import { ERROR_CODE_FORBIDDEN, ERROR_CODE_RATE_LIMITED } from '#/constants/errorCodes.ts'
import { ContactEmail } from '#/emails/ContactEmail.tsx'
import { env } from '#/env.ts'
import { clientIP, contactLimits, reserve } from '#/lib/abuse.server'
import { sendEmail } from '#/lib/email.ts'
import { createErrorResponse, createSuccessResponse } from '#/lib/responseFactory.ts'
import { verifyChallenge } from '#/lib/turnstile.server'
import type { ApiResponse } from '#/types/api.ts'

const ContactInputSchema = z.object({
	requestId: z.uuid(),
	website: z.string().optional(),
	name: z.string().trim().min(1).max(MAX_CONTACT_NAME_LENGTH),
	token: z.string().max(2048).optional(),
	email: z.email(),
	subject: z.string().trim().min(1).max(MAX_CONTACT_SUBJECT_LENGTH),
	message: z.string().trim().min(10).max(MAX_CONTACT_MESSAGE_LENGTH),
})

export const submitContactFormServerFn = createServerFn({ method: 'POST' })
	.validator((input: unknown) => ContactInputSchema.parse(input))
	.handler(async ({ data }): Promise<ApiResponse<null>> => {
		if (data.website) return createSuccessResponse(null)
		if (!(await verifyChallenge('contact', data.token)))
			return createErrorResponse('Security check failed. Please try again.', ERROR_CODE_FORBIDDEN)
		const reservation = await reserve(
			contactLimits(
				clientIP(getRequestHeaders()),
				data.email,
				data.subject,
				data.message,
				data.requestId,
			),
		)
		if (!reservation.allowed)
			return createErrorResponse(
				reservation.denied === 1
					? 'This message was already submitted. Please wait 15 minutes before sending it again.'
					: 'Too many requests. Please wait before sending another message.',
				ERROR_CODE_RATE_LIMITED,
			)
		try {
			await sendEmail({
				sender: 'site',
				idempotencyKey: `contact/${data.requestId}`,
				to: env.ADMIN_EMAIL,
				subject: `[Contact] ${data.subject}`,
				react: createElement(ContactEmail, {
					senderName: data.name,
					senderEmail: data.email,
					subject: data.subject,
					message: data.message,
				}),
			})
		} catch (error) {
			await reservation.release()
			throw error
		}
		return createSuccessResponse(null)
	})
