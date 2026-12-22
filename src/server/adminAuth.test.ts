// @vitest-environment node
import { beforeEach, expect, it, vi } from 'vitest'

const { getSession, config } = vi.hoisted(() => ({
	getSession: vi.fn(),
	config: { ADMIN_EMAIL: 'owner@example.com', ADMIN_USER_ID: 'owner' as string | undefined },
}))
vi.mock('@tanstack/react-start/server', () => ({ getRequestHeader: () => 'session=cookie' }))
vi.mock('#/env.ts', () => ({ env: config }))
vi.mock('#/lib/auth.ts', () => ({ auth: { api: { getSession } } }))

import { requireAdmin } from './adminAuth.ts'

beforeEach(() => {
	config.ADMIN_USER_ID = 'owner'
	getSession.mockReset()
})

it.each([
	null,
	{ id: 'owner', email: 'owner@example.com', emailVerified: false },
	{ id: 'attacker', email: 'owner@example.com', emailVerified: true },
	{ id: 'owner', email: 'attacker@example.com', emailVerified: true },
])('rejects absent, unverified, or mismatched accounts', async (user) => {
	getSession.mockResolvedValue(user ? { user } : null)
	expect(await requireAdmin()).toBeNull()
})

it('allows only the verified provisioned account, and fails closed without a pin', async () => {
	const user = { id: 'owner', email: 'owner@example.com', emailVerified: true }
	getSession.mockResolvedValue({ user })
	expect(await requireAdmin()).toEqual(user)
	expect(getSession).toHaveBeenCalledWith({ headers: new Headers({ cookie: 'session=cookie' }) })
	config.ADMIN_USER_ID = undefined
	expect(await requireAdmin()).toBeNull()
})
