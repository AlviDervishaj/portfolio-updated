import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import Header from './Header'

const { access, session } = vi.hoisted(() => ({
	access: vi.fn(),
	session: {
		isAdmin: undefined as boolean | undefined,
		user: { name: 'Reader', emailVerified: false },
		session: { id: 'first' },
	},
}))
vi.mock('#/server/admin.ts', () => ({ adminHasAccessServerFn: access }))
vi.mock('#/lib/auth-client.ts', () => ({ authClient: { useSession: () => ({ data: session }) } }))
vi.mock('./ThemeToggle', () => ({ default: () => null }))
vi.mock('./SlidingNav', () => ({ default: () => null }))
vi.mock('@tanstack/react-router', () => ({
	useNavigate: () => vi.fn(),
	Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => (
		<a href={to} {...props}>
			{children}
		</a>
	),
}))

afterEach(() => {
	cleanup()
	access.mockReset()
	session.user.emailVerified = false
	session.session.id = 'first'
	session.isAdmin = undefined
})
const admin = () => screen.queryByRole('menuitem', { name: 'Admin dashboard' })
const toggle = () =>
	fireEvent.keyDown(screen.getByRole('button', { name: 'Reader' }), { key: 'Enter' })

it('hides Admin immediately after signup without requesting access', () => {
	render(<Header />)
	toggle()
	expect(screen.getByRole('menu')).toBeTruthy()
	expect(admin()).toBeNull()
	expect(access).not.toHaveBeenCalled()
})

it.each([undefined, false])('hides Admin without an affirmative permission (%s)', (permission) => {
	session.user.emailVerified = true
	session.isAdmin = permission
	render(<Header />)
	toggle()
	expect(admin()).toBeNull()
	expect(screen.getAllByRole('menuitem')).toHaveLength(3)
	expect(access).not.toHaveBeenCalled()
})

it('renders Admin synchronously on every open and clears it on account switch', () => {
	session.user.emailVerified = true
	session.isAdmin = true
	const { rerender } = render(<Header />)
	toggle()
	expect(admin()?.getAttribute('href')).toBe('/admin')
	toggle()
	toggle()
	expect(admin()).toBeTruthy()
	session.session.id = 'second'
	session.isAdmin = false
	rerender(<Header />)
	toggle()
	expect(admin()).toBeNull()
	expect(access).not.toHaveBeenCalled()
})
