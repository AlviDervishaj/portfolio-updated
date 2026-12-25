// @vitest-environment node
import { expect, it, vi } from 'vitest'
import { submitContactFormServerFn } from './contact'

const { send, increment } = vi.hoisted(() => ({ send: vi.fn(), increment: vi.fn() }))
vi.mock('#/lib/email.ts', () => ({ sendEmail: send }))
vi.mock('#/db/index.ts', () => ({ db: { execute: increment } }))
vi.mock('#/env.ts', () => ({
	env: { ADMIN_EMAIL: 'recipient@example.invalid', BETTER_AUTH_SECRET: 'test-only' },
}))
vi.mock('@tanstack/react-start/server', () => ({
	getRequestHeaders: () => new Headers(),
	getRequestIP: () => '192.0.2.1',
}))
vi.mock('@tanstack/react-start', () => ({
	createServerFn: () => ({
		validator: (parse: (data: unknown) => unknown) => ({
			handler:
				(run: (request: { data: unknown }) => unknown) =>
				({ data }: { data: unknown }) =>
					run({ data: parse(data) }),
		}),
	}),
}))
it('enforces the hourly contact limit before sending email', async () => {
	increment.mockImplementation(() => ({
		rows: [{ denied: increment.mock.calls.length > 3 ? 2 : 0 }],
	}))
	const submit = () =>
		submitContactFormServerFn({
			data: {
				requestId: crypto.randomUUID(),
				name: 'Test',
				email: 'sender@example.invalid',
				subject: 'Project',
				message: 'A sample message',
			},
		})
	for (let i = 0; i < 3; i++) expect((await submit()).success).toBe(true)
	expect(await submit()).toMatchObject({ success: false, code: 'RATE_LIMITED' })
	expect(increment).toHaveBeenCalledTimes(4)
	expect(send).toHaveBeenCalledTimes(3)
	expect(send).toHaveBeenCalledWith(expect.objectContaining({ sender: 'site' }))
})

it('silently discards honeypot submissions before calling external services', async () => {
	vi.clearAllMocks()
	const response = await submitContactFormServerFn({
		data: {
			website: 'bot',
			requestId: crypto.randomUUID(),
			name: 'Test',
			email: 'test@example.invalid',
			subject: 'Hi',
			message: 'test content',
		},
	})
	expect(response.success).toBe(true)
	expect(send).not.toHaveBeenCalled()
	expect(increment).not.toHaveBeenCalled()
})
