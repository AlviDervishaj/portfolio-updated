'use server'

import { Resend } from 'resend'
import { env } from '#/env.ts'
import { reserve, type WindowLimit } from './abuse.server'

import { emailSenders } from './emailSender'

const resend = new Resend(env.RESEND_API_KEY)

export type EmailPayload = {
	sender: keyof typeof emailSenders
	to: string
	subject: string
	campaign?: boolean
	recovery?: boolean
	idempotencyKey?: string
	notificationRecipient?: string
	react: React.ReactElement
}

export class MailLimitError extends Error {}
export async function sendEmail(payload: EmailPayload): Promise<void> {
	await deliverEmail(payload)
}
export async function deliverEmail({
	campaign,
	sender,
	to,
	subject,
	react,
	idempotencyKey,
	recovery = false,
	notificationRecipient,
}: EmailPayload) {
	// Leave the last ten daily slots for password recovery. Count delivery attempts conservatively.
	const limits: WindowLimit[] = [['mail-day', recovery ? 90 : 80, 86400]]
	if (campaign) limits.push(['campaign-day', 20, 86400], ['campaign-month', 500, 31 * 86400])
	if (notificationRecipient) limits.push([`account-notice:${notificationRecipient}`, 6, 3600])
	const budget = await reserve(limits)
	if (!budget.allowed) throw new MailLimitError('Daily email limit reached. Please try later.')
	const { data, error } = await resend.emails.send(
		{
			from: emailSenders[sender],
			to,
			subject,
			react,
		},
		{ idempotencyKey },
	)
	if (error) throw new Error(error.message)
	return data?.id
}
