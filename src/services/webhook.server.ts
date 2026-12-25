import { createHash } from 'node:crypto'
import { Resend } from 'resend'
import { env } from '#/env'
import { recordEvent } from './campaigns.server'

export async function receive(request: Request) {
	const webhookSecret = env.RESEND_WEBHOOK_SECRET
	if (!webhookSecret) return new Response(null, { status: 503 })
	const headers = {
		id: request.headers.get('svix-id') ?? '',
		timestamp: request.headers.get('svix-timestamp') ?? '',
		signature: request.headers.get('svix-signature') ?? '',
	}
	if (!headers.id || !headers.signature || !headers.timestamp)
		return new Response(null, { status: 400 })
	const payload = await request.text()
	if (payload.length > 131072) return new Response(null, { status: 413 })
	let event: ReturnType<Resend['webhooks']['verify']>
	try {
		event = new Resend(env.RESEND_API_KEY).webhooks.verify({ payload, headers, webhookSecret })
	} catch {
		return new Response(null, { status: 400 })
	}
	if (
		event.type === 'email.delivered' ||
		event.type === 'email.bounced' ||
		event.type === 'email.complained'
	) {
		const suppress =
			event.type === 'email.complained' ||
			(event.type === 'email.bounced' && event.data.bounce.type.toLowerCase() === 'permanent')
		const address = event.data.to.length === 1 ? event.data.to[0] : null
		await recordEvent(
			headers.id,
			event.data.email_id,
			event.type,
			new Date(event.created_at),
			suppress && address
				? createHash('sha256').update(address.trim().toLowerCase()).digest('hex')
				: undefined,
		)
	}
	return new Response(null, { status: 204 })
}
