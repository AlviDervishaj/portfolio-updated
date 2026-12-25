// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest'
import { verifyChallenge } from './turnstile.server'

const { env } = vi.hoisted(() => ({
	env: {
		TURNSTILE_ENABLED: 'true',
		TURNSTILE_SECRET_KEY: 'secret',
		VITE_TURNSTILE_SITE_KEY: 'public',
		VITE_APP_URL: 'https://shunger.dev',
	},
}))
vi.mock('#/env', () => ({ env }))
const valid = { success: true, hostname: 'shunger.dev', action: 'contact' }
afterEach(() => {
	vi.unstubAllGlobals()
	env.TURNSTILE_ENABLED = 'true'
	env.TURNSTILE_SECRET_KEY = 'secret'
})
it('only skips verification when disabled and rejects incomplete configuration', async () => {
	const send = vi.fn()
	vi.stubGlobal('fetch', send)
	env.TURNSTILE_ENABLED = 'false'
	expect(await verifyChallenge('signup')).toBe(true)
	env.TURNSTILE_ENABLED = 'true'
	for (const token of [null, '', ' ', 'x'.repeat(2049)])
		expect(await verifyChallenge('signup', token)).toBe(false)
	env.TURNSTILE_SECRET_KEY = ''
	expect(await verifyChallenge('signup', 'valid')).toBe(false)
	expect(send).not.toHaveBeenCalled()
})
it.each([
	{ success: false, 'error-codes': ['timeout-or-duplicate'] },
	{ action: 'signup' },
	{ hostname: 'www.shunger.dev' },
	{ success: 'true' },
	{ metadata: { result_with_testing_key: true } },
])('rejects invalid proof %j', async (override) => {
	const send = vi.fn().mockResolvedValue(Response.json({ ...valid, ...override }))
	vi.stubGlobal('fetch', send)
	expect(await verifyChallenge('contact', 'token')).toBe(false)
	expect(send).toHaveBeenCalledTimes(1)
})
it('retries transient errors with a stable validation ID and fails closed on outage', async () => {
	const send = vi
		.fn()
		.mockRejectedValue(Error('offline'))
		.mockResolvedValueOnce(new Response('', { status: 503 }))
		.mockResolvedValueOnce(Response.json(valid))
	vi.stubGlobal('fetch', send)
	expect(await verifyChallenge('contact', 'token')).toBe(true)
	expect(send.mock.calls[0][1].body).toEqual(send.mock.calls[1][1].body)
	expect(JSON.parse(send.mock.calls[0][1].body).idempotency_key).toBeTruthy()
	expect(await verifyChallenge('contact', 'another')).toBe(false)
	expect(send).toHaveBeenCalledTimes(4)
})
it.each([
	'contact',
	'newsletter',
	'reset',
	'signup',
	'resend',
] as const)('rejects reused proof on %s', async (action) => {
	const seen = new Set<string>()
	vi.stubGlobal(
		'fetch',
		vi.fn(async (_, options) => {
			const { idempotency_key: key } = JSON.parse(options.body)
			const success = !seen.size || seen.has(key)
			seen.add(key)
			return Response.json({ ...valid, action, success })
		}),
	)
	expect(await verifyChallenge(action, 'proof')).toBe(true)
	expect(await verifyChallenge(action, 'proof')).toBe(false)
	expect(seen.size).toBe(2)
})
