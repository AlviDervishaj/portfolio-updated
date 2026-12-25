import './lib/validationMode'
import { createRouter as createTanStackRouter } from '@tanstack/react-router'
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query'
import { getContext } from './integrations/tanstack-query/root-provider'
import { routeTree } from './routeTree.gen'

export function getRouter() {
	const context = getContext()

	const router = createTanStackRouter({
		routeTree,
		// The Vite development client injects inline refresh scripts. Test CSP on the built app.
		ssr:
			import.meta.env.SSR && import.meta.env.PROD
				? { nonce: crypto.randomUUID().replaceAll('-', '') }
				: undefined,
		context,
		scrollRestoration: true,
		defaultPreload: 'intent',
		defaultPreloadStaleTime: 0,
	})

	setupRouterSsrQueryIntegration({ router, queryClient: context.queryClient })

	return router
}

declare module '@tanstack/react-router' {
	interface Register {
		router: ReturnType<typeof getRouter>
	}
}
