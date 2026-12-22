import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/og')({
	server: {
		handlers: {
			GET: async ({ request }) => {
				const { handleOgRequest } = await import('#/lib/og.server')
				return handleOgRequest(request)
			},
		},
	},
})
