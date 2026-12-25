import { createHmac } from 'node:crypto'
import { isIP } from 'node:net'
import { getRequestIP } from '@tanstack/react-start/server'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { db } from '#/db/index.ts'
import { rateLimitEvents } from '#/db/schema.ts'
import { env } from '#/env'
import { VERCEL_CLIENT_IP } from './authOptions.server'

// Vercel sets the client header at its own edge. Never accept arbitrary forwarded chains.
export function clientIP(headers: Headers) {
	const ip =
		process.env.VERCEL === '1'
			? headers.get(VERCEL_CLIENT_IP)?.split(',')[0]?.trim()
			: getRequestIP({ xForwardedFor: false })
	return ip && isIP(ip) ? ip : 'unknown'
}

export function privateKey(value: string) {
	return createHmac('sha256', env.BETTER_AUTH_SECRET).update(value).digest('hex')
}

export type WindowLimit = readonly [key: string, max: number, seconds: number]

export async function reserve(limits: WindowLimit[]) {
	const token = crypto.randomUUID()
	const {
		rows: [{ denied }],
	} = await db.execute<{ denied: number }>(
		sql`select reserve_rate_limits(${JSON.stringify(limits)}::jsonb, ${token}::uuid) as denied`,
	)
	return {
		allowed: denied === 0,
		denied,
		release: async () => {
			if (denied !== 0) return
			await db.delete(rateLimitEvents).where(
				and(
					inArray(
						rateLimitEvents.key,
						limits.map(([key]) => key),
					),
					eq(rateLimitEvents.reservation, token),
				),
			)
		},
	}
}

export function contactLimits(
	ip: string,
	email: string,
	subject: string,
	message: string,
	requestId: string,
): WindowLimit[] {
	const sender = privateKey(email.trim().toLowerCase())
	const content = privateKey(
		JSON.stringify([sender, subject.trim(), message.trim().replace(/\s+/g, ' ')]),
	)
	return [
		[`duplicate:${content}`, 1, 900],
		[`contact-ip:${privateKey(ip)}`, 3, 3600],
		[`contact-email:${sender}`, 3, 3600],
		['contact-hour', 20, 3600],
		['contact-day', 50, 86400],
		[`contact-request:${privateKey(requestId)}`, 1, 86400],
	]
}
