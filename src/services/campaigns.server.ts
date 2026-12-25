import { and, count, desc, eq, gt, isNotNull, isNull, sql } from 'drizzle-orm'
import { createElement } from 'react'
import { db } from '#/db'
import {
	campaigns as c,
	deliveries as d,
	mailEvents as events,
	newsletterSubscribers as s,
	suppressions,
} from '#/db/schema'
import { CampaignEmail } from '#/emails/CampaignEmail'
import { env } from '#/env'
import { deliverEmail, MailLimitError } from '#/lib/email'

export function canPublish() {
	return env.NEWSLETTER_PUBLISH_ENABLED === 'true' && !!env.RESEND_WEBHOOK_SECRET
}
const active = and(isNotNull(s.confirmedAt), isNull(s.unsubscribedAt))
const eligible = and(
	active,
	sql`not exists(select 1 from newsletter_suppressions where address_hash=encode(sha256(convert_to(lower(trim(${s.email})),'UTF8')),'hex'))`,
)
export async function subscribers(filter: { q: string; status: string; after?: string }) {
	const rows = await db
		.select({
			id: s.id,
			email: s.email,
			createdAt: s.createdAt,
			confirmedAt: s.confirmedAt,
			unsubscribedAt: s.unsubscribedAt,
		})
		.from(s)
		.where(
			and(
				filter.q ? sql`strpos(lower(${s.email}),lower(${filter.q}))>0` : undefined,
				filter.after ? gt(s.id, filter.after) : undefined,
				filter.status === 'active'
					? active
					: filter.status === 'pending'
						? and(isNull(s.confirmedAt), isNull(s.unsubscribedAt))
						: filter.status === 'unsubscribed'
							? isNotNull(s.unsubscribedAt)
							: undefined,
			),
		)
		.orderBy(s.id)
		.limit(26)
	return { rows: rows.slice(0, 25), next: rows.length > 25 ? rows[24].id : null }
}
export async function overview() {
	const [drafts, counts, stats, audience] = await Promise.all([
		db.select().from(c).orderBy(desc(c.updatedAt)).limit(25),
		db
			.select({ id: d.campaignId, state: d.state, n: count() })
			.from(d)
			.groupBy(d.campaignId, d.state),
		db
			.select({ kind: events.kind, n: count() })
			.from(events)
			.innerJoin(d, eq(d.providerId, events.providerId))
			.groupBy(events.kind),
		db.select({ n: count() }).from(s).where(eligible),
	])
	return { drafts, counts, stats, audience: audience[0].n, enabled: canPublish() }
}
type Revision = { id: string; revision: number }
export async function saveDraft({
	id,
	revision,
	subject,
	body,
}: Revision & { subject: string; body: string }) {
	const rows =
		revision === 0
			? await db.insert(c).values({ id, subject, body }).onConflictDoNothing().returning()
			: await db
					.update(c)
					.set({ subject, body, revision: revision + 1, updatedAt: new Date() })
					.where(and(eq(c.id, id), eq(c.revision, revision), isNull(c.publishedAt)))
					.returning()
	if (rows[0]) return rows[0]
	const [existing] = await db.select().from(c).where(eq(c.id, id))
	if (existing && !existing.publishedAt && existing.subject === subject && existing.body === body)
		return existing
	throw Error('Draft changed. Reload before editing.')
}
export async function publish({ id, revision }: Revision) {
	if (!canPublish()) throw Error('Publishing disabled')
	await db.transaction(async (tx) => {
		const [frozen] = await tx
			.update(c)
			.set({ publishedAt: new Date(), updatedAt: new Date() })
			.where(and(eq(c.id, id), eq(c.revision, revision), isNull(c.publishedAt)))
			.returning()
		if (!frozen) {
			const [existing] = await tx
				.select()
				.from(c)
				.where(and(eq(c.id, id), eq(c.revision, revision), isNotNull(c.publishedAt)))
			if (!existing) throw Error('Stale draft')
			return
		}
		await tx.execute(sql`insert into newsletter_deliveries(campaign_id,subscriber_id,consent_at)
 select ${id},id,confirmed_at from newsletter_subscribers where ${eligible} on conflict do nothing`)
	})
}
export async function testDraft({ id, revision }: Revision, email: string) {
	const [draft] = await db
		.select()
		.from(c)
		.where(and(eq(c.id, id), eq(c.revision, revision), isNull(c.publishedAt)))
	if (!draft) throw Error('Stale draft')
	await deliverEmail({
		sender: 'personal',
		campaign: true,
		subject: `[Test] ${draft.subject}`,
		to: email,
		idempotencyKey: `preview/${id}/${revision}`,
		react: createElement(CampaignEmail, draft),
	})
}
// Each step claims one row. A lost response stays in review and is never silently replayed.
export async function sendNext(id: string) {
	if (!canPublish()) throw Error('Publishing disabled')
	const claim = await db.transaction(async (tx) => {
		const [row] = await tx
			.select()
			.from(d)
			.where(and(eq(d.campaignId, id), eq(d.state, 'queued')))
			.orderBy(d.subscriberId)
			.limit(1)
			.for('update', { skipLocked: true })
		if (!row) return
		await tx
			.update(d)
			.set({ state: 'review', startedAt: new Date() })
			.where(and(eq(d.campaignId, id), eq(d.subscriberId, row.subscriberId)))
		return row
	})
	if (!claim) return 'complete'
	const target = and(eq(d.campaignId, id), eq(d.subscriberId, claim.subscriberId))
	const [recipient] = await db
		.select({ subject: c.subject, body: c.body, email: s.email, token: s.token })
		.from(d)
		.innerJoin(c, eq(c.id, d.campaignId))
		.innerJoin(s, eq(s.id, d.subscriberId))
		.where(and(target, isNotNull(c.publishedAt), eq(s.confirmedAt, d.consentAt), eligible))
	if (!recipient) {
		await db.update(d).set({ state: 'skipped' }).where(target)
		return 'skipped'
	}
	try {
		const providerId = await deliverEmail({
			campaign: true,
			sender: 'personal',
			to: recipient.email,
			subject: recipient.subject,
			idempotencyKey: `newsletter/${id}/${claim.subscriberId}`,
			react: createElement(CampaignEmail, {
				subject: recipient.subject,
				body: recipient.body,
				unsubscribeUrl: `${env.VITE_APP_URL}/api/newsletter/unsubscribe?token=${recipient.token}`,
			}),
		})
		if (!providerId) return 'review'
		await db.update(d).set({ state: 'sent', providerId }).where(target)
		return 'sent'
	} catch (error) {
		if (error instanceof MailLimitError) {
			await db.update(d).set({ state: 'queued', startedAt: null }).where(target)
			return 'limited'
		}
		return 'review'
	}
}
export async function recordEvent(
	id: string,
	providerId: string,
	kind: string,
	createdAt: Date,
	addressHash?: string,
) {
	await db.transaction(async (tx) => {
		await tx.insert(events).values({ id, providerId, kind, createdAt }).onConflictDoNothing()
		if (addressHash) await tx.insert(suppressions).values({ addressHash }).onConflictDoNothing()
	})
}
export async function renderPreview({ id, revision }: Revision) {
	const [draft] = await db
		.select()
		.from(c)
		.where(and(eq(c.id, id), eq(c.revision, revision)))
	if (!draft) throw Error('Stale draft')
	const { renderToStaticMarkup } = await import('react-dom/server')
	return renderToStaticMarkup(createElement(CampaignEmail, draft))
}
