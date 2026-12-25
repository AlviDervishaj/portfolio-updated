import { createFileRoute } from '@tanstack/react-router'
import { receive } from '#/services/webhook.server'
export const Route = createFileRoute('/api/newsletter/events')({
	server: { handlers: { POST: ({ request }) => receive(request) } },
})
