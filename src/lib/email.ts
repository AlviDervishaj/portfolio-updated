'use server'

import { Resend } from 'resend'
import { env } from '#/env.ts'
import { reserve } from './abuse.server'

const resend = new Resend(env.RESEND_API_KEY)

const FROM_ADDRESS = 'portfolio@shunger.dev'

export type EmailPayload = {
	to: string
	subject: string
	recovery?: boolean
	idempotencyKey?: string
	react: React.ReactElement
}

export async function sendEmail({
	to,
	subject,
	react,
	idempotencyKey,
	recovery = false,
}: EmailPayload): Promise<void> {
	// Leave the last ten daily slots for password recovery. Count delivery attempts conservatively.
	const budget = await reserve([['mail-day', recovery ? 90 : 80, 86400]])
	if (!budget.allowed) throw new Error('Daily email limit reached. Please try later.')
	const { error } = await resend.emails.send(
		{
			from: FROM_ADDRESS,
			to,
			subject,
			react,
		},
		{ idempotencyKey },
	)
	if (error) throw new Error(error.message)
}
