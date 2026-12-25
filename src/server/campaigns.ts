import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
	overview,
	publish,
	renderPreview,
	saveDraft,
	sendNext,
	subscribers,
	testDraft,
} from '#/services/campaigns.server'
import { requireAdmin } from './adminAuth'

async function admin() {
	const user = await requireAdmin()
	if (!user) throw Error('Forbidden')
	return user
}
const revision = z.object({ id: z.uuid(), revision: z.number().int().positive() })
export const listReaders = createServerFn({ method: 'POST' })
	.validator(
		z.object({
			q: z.string().trim().max(254),
			status: z.enum(['all', 'active', 'pending', 'unsubscribed']),
			after: z.uuid().optional(),
		}),
	)
	.handler(async ({ data }) => {
		await admin()
		return subscribers(data)
	})
export const listCampaigns = createServerFn({ method: 'POST' }).handler(async () => {
	await admin()
	return overview()
})
export const editDraft = createServerFn({ method: 'POST' })
	.validator(
		revision.extend({
			revision: z.number().int().nonnegative(),
			subject: z
				.string()
				.trim()
				.min(1)
				.max(120)
				.regex(/^[^\r\n]+$/),
			body: z.string().trim().min(1).max(12000),
		}),
	)
	.handler(async ({ data }) => {
		await admin()
		return saveDraft(data)
	})
export const previewDraft = createServerFn({ method: 'POST' })
	.validator(revision)
	.handler(async ({ data }) => {
		const user = await admin()
		await testDraft(data, user.email)
	})
export const freezeDraft = createServerFn({ method: 'POST' })
	.validator(revision)
	.handler(async ({ data }) => {
		await admin()
		await publish(data)
	})
export const advanceCampaign = createServerFn({ method: 'POST' })
	.validator(z.object({ id: z.uuid() }))
	.handler(async ({ data }) => {
		await admin()
		return sendNext(data.id)
	})
export const renderDraft = createServerFn({ method: 'POST' })
	.validator(revision)
	.handler(async ({ data }) => {
		await admin()
		return renderPreview(data)
	})
