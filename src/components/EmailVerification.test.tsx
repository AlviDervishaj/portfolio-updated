import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const { sendVerificationEmail, useSession } = vi.hoisted(() => ({
	sendVerificationEmail: vi.fn(),
	useSession: vi.fn(),
}))
vi.mock('#/lib/auth-client.ts', () => ({ authClient: { sendVerificationEmail, useSession } }))

import { EmailVerification } from './EmailVerification.tsx'

afterEach(() => {
	cleanup()
	vi.resetAllMocks()
})

it('requests verification for the signed-in email and reports delivery errors', async () => {
	useSession.mockReturnValue({
		data: { user: { email: 'owner@example.com', emailVerified: false } },
	})
	sendVerificationEmail
		.mockResolvedValueOnce({ error: null })
		.mockRejectedValueOnce(new Error('offline'))
	render(<EmailVerification />)
	fireEvent.click(screen.getByRole('button', { name: 'Verify email' }))
	await screen.findByText(
		'Verification requested. Check your inbox, or try again if no email arrives.',
	)
	expect(sendVerificationEmail).toHaveBeenCalledWith({
		email: 'owner@example.com',
		callbackURL: new URL('/settings/profile', window.location.origin).href,
	})
	fireEvent.click(screen.getByRole('button', { name: 'Verify email' }))
	await screen.findByText('Could not send verification email. Please try again.')
	await waitFor(() => expect(screen.getByRole('button').hasAttribute('disabled')).toBe(false))
})

it('shows verified state without offering another email', () => {
	useSession.mockReturnValue({ data: { user: { emailVerified: true } } })
	render(<EmailVerification />)
	expect(screen.getByText('Email verified.')).toBeTruthy()
	expect(screen.queryByRole('button')).toBeNull()
})

it('loads one widget script on demand and uses a fresh token after failed delivery', async () => {
	const config = document.createElement('meta')
	config.name = 'turnstile-site-key'
	config.content = 'local'
	document.head.append(config)
	useSession.mockReturnValue({
		data: { user: { email: 'reader@example.org', emailVerified: false } },
	})
	sendVerificationEmail
		.mockRejectedValueOnce(Error('offline'))
		.mockResolvedValueOnce({ error: null })
	const remove = vi.fn()
	const disconnect = vi.fn()
	vi.stubGlobal(
		'ResizeObserver',
		class {
			constructor(private notify: (entries: { contentRect: { width: number } }[]) => void) {}
			observe() {
				this.notify([{ contentRect: { width: 240 } }])
			}
			disconnect = disconnect
		},
	)
	let count = 0
	const selector = 'script[src*="challenges.cloudflare.com"]'
	try {
		render(<EmailVerification />)
		expect(document.querySelector(selector)).toBeNull()
		const button = screen.getByRole('button', { name: 'Verify email' })
		fireEvent.click(button)
		window.turnstile = {
			render: (node, o) => {
				expect(o.size).toBe('normal')
				expect(node.style.zoom).toBe('0.8')
				const id = String(++count)
				queueMicrotask(() => (o.callback as (token: string) => void)(id))
				return id
			},
			remove,
		}
		document.querySelector(selector)?.dispatchEvent(new Event('load'))
		await screen.findByText(/Could not send/)
		fireEvent.click(button)
		await screen.findByText(/Verification requested/)
		expect(
			sendVerificationEmail.mock.calls.map(
				([options]) => options.fetchOptions.headers['x-captcha-response'],
			),
		).toEqual(['1', '2'])
		expect(remove).toHaveBeenCalledTimes(2)
		expect(disconnect).toHaveBeenCalledTimes(2)
		expect(document.querySelectorAll(selector)).toHaveLength(1)
	} finally {
		vi.unstubAllGlobals()
		config.remove()
		document.querySelector(selector)?.remove()
		delete window.turnstile
	}
})
