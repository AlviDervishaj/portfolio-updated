import { createFileRoute } from '@tanstack/react-router'
import { newsletterRedirect } from '#/lib/newsletterRedirect'
import { unsubscribeNewsletterServerFn } from '#/server/newsletter'
export const Route = createFileRoute('/api/newsletter/unsubscribe')({
	server: {
		handlers: {
			GET: ({ request }) =>
				newsletterRedirect(
					request,
					'unsubscribed',
					async (token) => (await unsubscribeNewsletterServerFn({ data: { token } })).success,
				),
		},
	},
})
