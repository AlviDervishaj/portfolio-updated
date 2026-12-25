import { createServerFn } from '@tanstack/react-start'

import { eq } from 'drizzle-orm'
import { db } from '#/db'
import { newsletterSubscribers as s } from '#/db/schema'
import { unsubscribeFromNewsletter } from '#/services/newsletter'
import { verifiedUser } from './visitor'

async function reader() {
	const user = await verifiedUser()
	if (!user) return null
	const email = user.email
	const [row] = await db.select().from(s).where(eq(s.email, email))
	return { email, row }
}
export const preferences = createServerFn({ method: 'POST' }).handler(async () => {
	const current = await reader()
	if (!current) return null
	const { email, row } = current
	return {
		email,
		status:
			!row || row.unsubscribedAt ? 'Off' : row.confirmedAt ? 'Subscribed' : 'Pending confirmation',
	}
})
export const optOut = createServerFn({ method: 'POST' }).handler(async () => {
	const current = await reader()
	if (!current) throw Error('Verify your email first.')
	if (current.row) await unsubscribeFromNewsletter(current.row.token)
})
