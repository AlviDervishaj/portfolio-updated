import { sentinelClient } from '@better-auth/infra/client'
import { customSessionClient } from 'better-auth/client/plugins'
import { createAuthClient } from 'better-auth/react'
import type { auth } from './auth'
export const authClient = createAuthClient({
	baseURL: import.meta.env.SSR ? import.meta.env.VITE_APP_URL : window.location.origin,
	plugins: [customSessionClient<typeof auth>(), sentinelClient()],
})
