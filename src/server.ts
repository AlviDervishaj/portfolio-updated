import { createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server'
import { createServerEntry } from '@tanstack/react-start/server-entry'
import { documentPolicy, protectResponse } from './lib/securityHeaders.server'

const handle = createStartHandler((context) => {
	const nonce = context.router.options.ssr?.nonce
	if (nonce) {
		context.responseHeaders.set(
			'Content-Security-Policy',
			documentPolicy(nonce, import.meta.env.VITE_UMAMI_URL),
		)
		context.responseHeaders.set('Cache-Control', 'private, no-store')
	}
	return defaultStreamHandler(context)
})
export default createServerEntry({
	fetch: async (...args) => protectResponse(await handle(...args)),
})
