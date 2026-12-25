// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { optOut, preferences } from './preferences'

const { getSession, read, stop } = vi.hoisted(() => ({
	getSession: vi.fn(),
	read: vi.fn(),
	stop: vi.fn(),
}))
vi.mock('#/lib/auth.ts', () => ({ auth: { api: { getSession } } }))
vi.mock('#/db', () => ({ db: { select: () => ({ from: () => ({ where: read }) }) } }))
vi.mock('#/services/newsletter', () => ({ unsubscribeFromNewsletter: stop }))
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: () => '' }))
vi.mock('@tanstack/react-start', () => ({
	createServerFn: () => ({ handler: (action: unknown) => action }),
}))
it.each([
	null,
	{ user: { emailVerified: false } },
])('rejects unverified preferences %j', async (session) => {
	getSession.mockResolvedValue(session)
	expect(await preferences()).toBeNull()
	await expect(optOut()).rejects.toThrow()
	expect(read).not.toHaveBeenCalled()
})
it('returns no token and stops only the subscription on the current verified account', async () => {
	const email = 'reader@example.org'
	getSession.mockResolvedValue({ user: { email, emailVerified: true } })
	read.mockResolvedValue([{ confirmedAt: new Date(), token: 'current' }])
	expect(await preferences()).toEqual({ email, status: 'Subscribed' })
	await optOut()
	expect(stop).toHaveBeenCalledWith('current')
})
