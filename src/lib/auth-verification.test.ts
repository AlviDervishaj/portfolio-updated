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
vi.mock('@better-auth/infra', async () => {
	const { createAuthEndpoint, createAuthMiddleware } = await import('better-auth/api')
	const { z } = await import('zod')
	// Simulate Dash's authenticated middleware in the in-memory auth fixture only.
	return {
		dash: () => ({
			id: 'test-dash',
			endpoints: {
				fixtureUpdate: createAuthEndpoint(
					'/dash/update-user',
					{
						method: 'POST',
						body: z.object({ id: z.string(), email: z.string() }),
						use: [createAuthMiddleware(async (ctx) => ({ payload: { userId: ctx.body.id } }))],
					},
					async (ctx) =>
						ctx.json(
							await ctx.context.internalAdapter.updateUser(ctx.body.id, { email: ctx.body.email }),
						),
				),
			},
		}),
	}
})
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
	expect(payload.sender).toBe('site')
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
	await auth.api.verifyEmail({ query: { token } })
	expect(sendEmail).toHaveBeenCalledTimes(2)
	expect(sendEmail.mock.calls[1][0]).toMatchObject({
		to: email,
		sender: 'personal',
		subject: 'Welcome to shunger.dev',
	})
	expect(renderToStaticMarkup(sendEmail.mock.calls[1][0].react)).toContain('/blog')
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

it('alerts only the previous mailbox after a Dash email change', async () => {
	const email = 'before@example.com'
	const { user } = await auth.api.signUpEmail({
		body: { name: 'Test', password: 'test-password-123', email },
	})
	const update = async (address: string) =>
		auth.handler(
			new Request('http://localhost:3000/api/auth/dash/update-user', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ id: user.id, email: address }),
			}),
		)
	sendEmail.mockClear()
	expect((await update('after@example.com')).status).toBe(200)
	expect((await update('after@example.com')).status).toBe(200)
	expect(sendEmail).toHaveBeenCalledTimes(1)
	const notice = sendEmail.mock.calls[0][0]
	expect(notice).toMatchObject({
		to: email,
		sender: 'site',
		subject: 'Your email address was changed',
	})
	expect(renderToStaticMarkup(notice.react)).not.toContain('after@example.com')
})

it('alerts once per successful password change and reset, even if the reset token is replayed', async () => {
	const email = 'password@example.com',
		password = 'test-password-123'
	const { headers } = await auth.api.signUpEmail({
		body: { name: 'Test', email, password },
		returnHeaders: true,
	})
	const cookie = headers
		.getSetCookie()
		.map((h) => h.split(';')[0])
		.join('; ')
	const change = (currentPassword: string) =>
		auth.api.changePassword({
			headers: new Headers({ cookie }),
			body: { currentPassword, newPassword: 'next-password-456', revokeOtherSessions: true },
		})
	sendEmail.mockClear()
	await expect(change('wrong-password')).rejects.toThrow()
	expect(sendEmail).not.toHaveBeenCalled()
	await change(password)
	expect(sendEmail).toHaveBeenCalledTimes(1)
	expect(sendEmail.mock.calls[0][0]).toMatchObject({
		to: email,
		subject: 'Your password was changed',
	})
	await auth.api.requestPasswordReset({ body: { email, redirectTo: '/reset-password' } })
	expect(sendEmail.mock.calls[1][0].sender).toBe('site')
	const token = new URL(sendEmail.mock.calls[1][0].react.props.resetUrl).pathname.split('/').pop()
	const reset = () =>
		auth.api.resetPassword({ body: { token, newPassword: 'recovered-secret-789' } })
	await reset()
	await expect(reset()).rejects.toThrow()
	expect(sendEmail).toHaveBeenCalledTimes(3)
	const notice = sendEmail.mock.calls[2][0]
	expect(notice).toMatchObject({ to: email, sender: 'site', subject: 'Your password was changed' })
	const html = renderToStaticMarkup(notice.react)
	expect(html).toContain('/forgot-password')
	expect(html).not.toContain(token)
	expect(html).not.toContain('recovered-secret-789')
})

it('keeps verification successful when delivery of the welcome email fails', async () => {
	const email = 'unavailable@example.com',
		password = 'test-password-123'
	sendEmail.mockClear()
	await auth.api.signUpEmail({ body: { name: 'Test', email, password } })
	const token = new URL(sendEmail.mock.calls[0][0].react.props.url).searchParams.get('token') ?? ''
	const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
	try {
		sendEmail.mockRejectedValueOnce(new Error('unavailable'))
		await auth.api.verifyEmail({ query: { token } })
		expect(warn).toHaveBeenCalledWith('Account notification failed', 'welcome')
		const login = await auth.api.signInEmail({ body: { email, password } })
		expect(login.user.emailVerified).toBe(true)
	} finally {
		warn.mockRestore()
	}
})
