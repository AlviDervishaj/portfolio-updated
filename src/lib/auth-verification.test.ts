// @vitest-environment node

import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

const { owner, sendEmail } = vi.hoisted(() => ({
	owner: { TURNSTILE_ENABLED: 'false', ADMIN_USER_ID: '', ADMIN_EMAIL: 'owner@example.com' },
	sendEmail: vi.fn().mockResolvedValue(undefined),
}))
vi.mock('./abuse.server', () => ({
	clientIP: () => 'local',
	privateKey: (value: string) => value,
	reserve: async () => ({ allowed: true }),
}))
vi.mock('#/db/index.ts', () => ({ db: {} }))
vi.mock('#/env.ts', () => ({
	env: {
		get TURNSTILE_ENABLED() {
			return owner.TURNSTILE_ENABLED
		},
		get ADMIN_USER_ID() {
			return owner.ADMIN_USER_ID
		},
		ADMIN_EMAIL: owner.ADMIN_EMAIL,
		BETTER_AUTH_URL: 'http://localhost:3000',
		VITE_APP_URL: 'http://localhost:3000',
		BETTER_AUTH_SECRET: 'test-only-secret-with-at-least-thirty-two-characters',
	},
}))
vi.mock('#/lib/email.ts', () => ({ sendEmail }))
vi.mock('@better-auth/infra', () => ({ dash: () => ({ id: 'test-dash' }) }))
vi.mock('better-auth/tanstack-start', () => ({
	tanstackStartCookies: () => ({ id: 'test-cookies' }),
}))
vi.mock('better-auth/adapters/drizzle', async () => {
	const { memoryAdapter } = await import('better-auth/adapters/memory')
	return {
		drizzleAdapter: () => memoryAdapter({ user: [], session: [], account: [], verification: [] }),
	}
})

import { auth } from './auth.ts'

it('verifies ownership only with a valid emailed token', async () => {
	const email = 'owner@example.com'
	const signedUp = await auth.api.signUpEmail({
		body: { email, name: 'Owner', password: 'test-password-123' },
	})
	expect(signedUp.user.emailVerified).toBe(false)
	owner.ADMIN_USER_ID = signedUp.user.id
	async function sessionPermission() {
		const login = await auth.api.signInEmail({
			body: { email, password: 'test-password-123' },
			returnHeaders: true,
		})
		const cookie = login.headers
			.getSetCookie()
			.map((header) => header.split(';')[0])
			.join('; ')
		const response = await auth.handler(
			new Request('http://localhost:3000/api/auth/get-session', { headers: { cookie } }),
		)
		expect(response.status).toBe(200)
		return (await response.json()).isAdmin
	}
	expect(await sessionPermission()).toBe(false)
	expect(sendEmail).toHaveBeenCalledTimes(1)
	const payload = sendEmail.mock.calls[0][0]
	expect(payload.to).toBe(email)
	expect(payload.subject).toBe('Verify your email')
	const html = renderToStaticMarkup(payload.react)
	const href = html.match(/href="([^"]+)"/)?.[1]?.replaceAll('&amp;', '&')
	const token = new URL(href ?? '').searchParams.get('token') ?? ''
	await expect(auth.api.verifyEmail({ query: { token: `${token}invalid` } })).rejects.toThrow()
	// Check persisted verification through an ordinary password sign-in, without cookie helpers.
	const before = await auth.api.signInEmail({
		body: { email, password: 'test-password-123' },
	})
	expect(before.user.emailVerified).toBe(false)
	await auth.api.verifyEmail({ query: { token } })
	const after = await auth.api.signInEmail({ body: { email, password: 'test-password-123' } })
	expect(after.user.emailVerified).toBe(true)
	expect(await sessionPermission()).toBe(true)
	owner.ADMIN_USER_ID = 'another-user'
	expect(await sessionPermission()).toBe(false)
})

it.each([
	'/sign-up/email',
	'/request-password-reset',
	'/send-verification-email',
])('rejects direct requests missing a challenge at %s', async (path) => {
	owner.TURNSTILE_ENABLED = 'true'
	const count = sendEmail.mock.calls.length
	try {
		const result = await auth.handler(
			new Request(`http://localhost:3000/api/auth${path}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					name: 'Reader',
					email: 'other@example.com',
					password: 'testing-secret123',
				}),
			}),
		)
		expect(result.status).toBe(403)
		expect((await result.json()).message).toMatch(/security check/i)
		expect(sendEmail).toHaveBeenCalledTimes(count)
	} finally {
		owner.TURNSTILE_ENABLED = 'false'
	}
})
