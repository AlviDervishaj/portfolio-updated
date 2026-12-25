import { createFileRoute } from '@tanstack/react-router'
import { newsletterRedirect } from '#/lib/newsletterRedirect'
import { confirmNewsletterServerFn } from '#/server/newsletter'
export const Route = createFileRoute('/api/newsletter/confirm')({
	server: {
		handlers: {
			GET: ({ request }) =>
				newsletterRedirect(
					request,
					'confirmed',
					async (token) => (await confirmNewsletterServerFn({ data: { token } })).success,
				),
		},
	},
})
