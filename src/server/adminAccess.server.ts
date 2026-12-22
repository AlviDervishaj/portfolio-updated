import { env } from '#/env.ts'

export function isAdminUser(user: { id: string; email: string; emailVerified: boolean }): boolean {
	return Boolean(
		env.ADMIN_USER_ID &&
			user.emailVerified &&
			user.id === env.ADMIN_USER_ID &&
			user.email === env.ADMIN_EMAIL,
	)
}
