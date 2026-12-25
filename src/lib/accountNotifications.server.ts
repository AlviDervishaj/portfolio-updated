import { createElement } from 'react'
import { type AccountEvent, AccountNotification, subjects } from '#/emails/AccountNotification'
import { env } from '#/env.ts'
import { privateKey } from './abuse.server'
import { sendEmail } from './email'

// Delivery failures must not make a committed account change appear to have failed.
export async function notifyAccount(event: AccountEvent, to: string, eventId: string) {
	try {
		await sendEmail({
			sender: event === 'welcome' ? 'personal' : 'site',
			to,
			subject: subjects[event],
			react: createElement(AccountNotification, { event, site: env.VITE_APP_URL }),
			idempotencyKey: `account/${event}/${privateKey(eventId)}`,
			notificationRecipient: privateKey(to.toLowerCase()),
		})
	} catch {
		// biome-ignore lint/suspicious/noConsole: Record only the event type, never addresses, tokens or provider errors.
		console.warn('Account notification failed', event)
	}
}
