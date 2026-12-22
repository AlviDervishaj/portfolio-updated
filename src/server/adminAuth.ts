'use server'

import { getRequestHeader } from '@tanstack/react-start/server'
import { auth } from '#/lib/auth.ts'
import { isAdminUser } from './adminAccess.server'

export async function requireAdmin() {
	const session = await auth.api.getSession({
		headers: new Headers({ cookie: getRequestHeader('cookie') ?? '' }),
	})
	return session?.user && isAdminUser(session.user) ? session.user : null
}
