'use server'
import { getRequestHeader } from '@tanstack/react-start/server'
import { auth } from '#/lib/auth.ts'

export async function currentSession() {
	const sessionResult = await auth.api.getSession({
		headers: new Headers({
			cookie: getRequestHeader('cookie') ?? '',
		}),
	})

	return sessionResult
}
export async function verifiedUser() {
	const session = await currentSession()
	return session?.user.emailVerified ? session.user : null
}
export async function resolveUserIdentifier(): Promise<string> {
	const sessionResult = await currentSession()
	if (sessionResult?.user) {
		return `user:${sessionResult.user.id}`
	}

	const ip = getRequestHeader('x-forwarded-for') ?? getRequestHeader('x-real-ip') ?? 'unknown'
	const ua = getRequestHeader('user-agent') ?? ''
	const raw = `${ip}:${ua}`

	const encoder = new TextEncoder()
	const data = encoder.encode(raw)
	const hashBuffer = await crypto.subtle.digest('SHA-256', data)
	const hashArray = Array.from(new Uint8Array(hashBuffer))
	return `anon:${hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')}`
}
