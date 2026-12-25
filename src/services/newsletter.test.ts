// @vitest-environment node
import { createHmac } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

const { pool, testSchema, sendEmail, deliverEmail } = await vi.hoisted(async () => {
	const { Pool } = await import('pg')
	const { randomUUID } = await import('node:crypto')
	const testSchema = `newsletter_test_${randomUUID().replaceAll('-', '')}`
	return {
		testSchema,
		sendEmail: vi.fn(),
		deliverEmail: vi.fn(),
		pool: new Pool({
			connectionString: process.env.NEWSLETTER_TEST_DATABASE_URL,
			options: `-c search_path=${testSchema}`,
		}),
	}
})

vi.mock('#/db/index.ts', async () => {
	const { drizzle } = await import('drizzle-orm/node-postgres')
	return { db: drizzle(pool) }
})

vi.mock('#/env.ts', () => ({
	env: {
		VITE_APP_URL: 'https://portfolio.test',
		RESEND_API_KEY: 're_test',
		RESEND_WEBHOOK_SECRET: 'whsec_dGVzdC1zZWNyZXQ=',
		NEWSLETTER_PUBLISH_ENABLED: 'true',
	},
}))
vi.mock('#/lib/email.ts', () => ({
	sendEmail,
	deliverEmail,
	MailLimitError: class extends Error {},
}))

import { MailLimitError } from '#/lib/email'
import {
	overview,
	publish,
	renderPreview,
	saveDraft,
	sendNext,
	subscribers,
} from './campaigns.server'
import {
	confirmNewsletterSubscription,
	getConfirmedSubscriberCount,
	subscribeToNewsletter,
	unsubscribeFromNewsletter,
} from './newsletter.ts'
import { receive } from './webhook.server'

const email = 'reader@example.com'
const databaseUrl = process.env.NEWSLETTER_TEST_DATABASE_URL
let schemaCreated = false

async function subscriber() {
	const result = await pool.query('select * from newsletter_subscribers where email = $1', [email])
	return result.rows[0]
}

describe.skipIf(!databaseUrl)('newsletter lifecycle with PostgreSQL', () => {
	beforeAll(async () => {
		const url = new URL(databaseUrl ?? '')
		if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.pathname !== '/portfolio_test') {
			throw new Error('Use a disposable local portfolio_test database')
		}
		await pool.query(`create schema ${testSchema}`)
		schemaCreated = true
		const migration = (
			await Promise.all(
				['0000_odd_vin_gonzales', '0002_newsletter'].map((name) =>
					readFile(`drizzle/${name}.sql`, 'utf8'),
				),
			)
		).join('\n')
		await pool.query(migration.replaceAll('"public".', `"${testSchema}".`))
	})

	beforeEach(async () => {
		await pool.query(
			'truncate newsletter_subscribers,newsletter_events,newsletter_suppressions,newsletter_campaigns cascade',
		)
		deliverEmail.mockReset()
		sendEmail.mockReset()
		sendEmail.mockResolvedValue(undefined)
	})

	afterAll(async () => {
		if (schemaCreated) await pool.query(`drop schema ${testSchema} cascade`)
		await pool.end()
	})

	it('sends confirmation and keeps new signups pending', async () => {
		await subscribeToNewsletter(email)
		const row = await subscriber()
		expect(row.confirmed_at).toBeNull()
		expect(await getConfirmedSubscriberCount()).toBe(0)
		expect(sendEmail).toHaveBeenCalledWith(
			expect.objectContaining({
				to: email,
				sender: 'personal',
				subject: 'Confirm your subscription',
				react: expect.objectContaining({
					props: {
						confirmUrl: `https://portfolio.test/api/newsletter/confirm?token=${row.token}`,
					},
				}),
			}),
		)
	})

	it('retries failed confirmation delivery and retains the pending token', async () => {
		sendEmail.mockRejectedValueOnce(new Error('Delivery failed'))
		await expect(subscribeToNewsletter(email)).rejects.toThrow('Delivery failed')
		const pending = await subscriber()
		await subscribeToNewsletter(email)
		await subscribeToNewsletter(email)
		expect((await subscriber()).token).toBe(pending.token)
		expect(sendEmail).toHaveBeenCalledTimes(3)
		expect(sendEmail.mock.calls[0][0].idempotencyKey).toBeTruthy()
		expect(new Set(sendEmail.mock.calls.map(([mail]) => mail.idempotencyKey)).size).toBe(1)
		expect(await confirmNewsletterSubscription(pending.token)).toBe(true)
	})

	it('confirms once and makes repeated signup and confirmation successful without new mail', async () => {
		await subscribeToNewsletter(email)
		const { token } = await subscriber()
		expect(await confirmNewsletterSubscription(token)).toBe(true)
		expect(await getConfirmedSubscriberCount()).toBe(1)
		expect(sendEmail).toHaveBeenLastCalledWith(
			expect.objectContaining({
				sender: 'personal',
				subject: "You're subscribed!",
				react: expect.objectContaining({
					props: {
						unsubscribeUrl: `https://portfolio.test/api/newsletter/unsubscribe?token=${token}`,
					},
				}),
			}),
		)
		const confirmedAt = (await subscriber()).confirmed_at
		await subscribeToNewsletter(email)
		expect(await confirmNewsletterSubscription(token)).toBe(true)
		expect((await subscriber()).confirmed_at).toEqual(confirmedAt)
		expect(sendEmail).toHaveBeenCalledTimes(2)
	})

	it('retains confirmation when welcome delivery fails and does not retry that email', async () => {
		await subscribeToNewsletter(email)
		const { token } = await subscriber()
		sendEmail.mockRejectedValueOnce(new Error('Welcome failed'))
		expect(await confirmNewsletterSubscription(token)).toBe(true)
		expect(await getConfirmedSubscriberCount()).toBe(1)
		expect(await confirmNewsletterSubscription(token)).toBe(true)
		expect(sendEmail).toHaveBeenCalledTimes(2)
	})

	it('requires fresh confirmation after unsubscribe and invalidates the old token', async () => {
		await subscribeToNewsletter(email)
		const { token: oldToken } = await subscriber()
		await confirmNewsletterSubscription(oldToken)
		expect(await unsubscribeFromNewsletter(oldToken)).toBe(true)
		expect(await confirmNewsletterSubscription(oldToken)).toBe(false)
		expect(await getConfirmedSubscriberCount()).toBe(0)
		await subscribeToNewsletter(email)
		const row = await subscriber()
		expect(row.token).not.toBe(oldToken)
		expect(row.confirmed_at).toBeNull()
		expect(row.unsubscribed_at).toBeNull()
		expect(await confirmNewsletterSubscription(oldToken)).toBe(false)
		expect(await unsubscribeFromNewsletter(oldToken)).toBe(false)
		expect(await getConfirmedSubscriberCount()).toBe(0)
		expect(await confirmNewsletterSubscription(row.token)).toBe(true)
		expect(await getConfirmedSubscriberCount()).toBe(1)
	})

	it('does not reactivate an unsubscribed pending signup through its old confirmation link', async () => {
		await subscribeToNewsletter(email)
		const { token } = await subscriber()
		await unsubscribeFromNewsletter(token)
		expect(await confirmNewsletterSubscription(token)).toBe(false)
		expect(await getConfirmedSubscriberCount()).toBe(0)
		expect(sendEmail).toHaveBeenCalledTimes(1)
	})

	it('rejects unknown confirmation tokens without sending mail', async () => {
		expect(await confirmNewsletterSubscription(crypto.randomUUID())).toBe(false)
		expect(sendEmail).not.toHaveBeenCalled()
	})

	it('handles concurrent signups and sends just one welcome for concurrent confirmations', async () => {
		await Promise.all(Array.from({ length: 5 }, () => subscribeToNewsletter(email)))
		expect((await pool.query('select * from newsletter_subscribers')).rows).toHaveLength(1)
		const { token } = await subscriber()
		expect(
			sendEmail.mock.calls.every(([message]) => message.react.props.confirmUrl.endsWith(token)),
		).toBe(true)
		sendEmail.mockClear()
		const results = await Promise.all(
			Array.from({ length: 5 }, () => confirmNewsletterSubscription(token)),
		)
		expect(results).toEqual([true, true, true, true, true])
		expect(sendEmail).toHaveBeenCalledTimes(1)
	})
	it('freezes once, skips withdrawn consent and serializes concurrent delivery', async () => {
		const draft = {
			id: crypto.randomUUID(),
			revision: 0,
			subject: 'Hello',
			body: '<script>alert(1)</script>',
		}
		const saved = await saveDraft(draft)
		expect((await saveDraft(draft)).revision).toBe(1)
		expect(await renderPreview(saved)).toContain('&lt;script&gt;')
		await expect(saveDraft({ ...draft, subject: 'changed' })).rejects.toThrow()
		await pool.query(
			"insert into newsletter_subscribers(email,token,confirmed_at) values ('a@example.org',gen_random_uuid(),now()),('b@example.org',gen_random_uuid(),now()),('c@example.org',gen_random_uuid(),null)",
		)
		await Promise.all([publish(saved), publish(saved)])
		await pool.query(
			"update newsletter_subscribers set unsubscribed_at=now() where email='a@example.org'",
		)
		deliverEmail.mockResolvedValue('provider')
		await Promise.all([sendNext(saved.id), sendNext(saved.id), sendNext(saved.id)])
		expect(deliverEmail).toHaveBeenCalledTimes(1)
		expect(deliverEmail.mock.calls[0][0].to).toBe('b@example.org')
		expect((await overview()).counts.map((x) => x.state).sort()).toEqual(['sent', 'skipped'])
		expect((await subscribers({ q: 'b@', status: 'active' })).rows[0]).not.toHaveProperty('token')
		await expect(saveDraft({ ...saved, subject: 'edit' })).rejects.toThrow()
	})
	it('pauses on quota and holds an uncertain result for review', async () => {
		const saved = await saveDraft({
			id: crypto.randomUUID(),
			revision: 0,
			subject: 'Hi',
			body: 'test',
		})
		await pool.query(
			"insert into newsletter_subscribers(email,token,confirmed_at) values ('a@example.org',gen_random_uuid(),now())",
		)
		await publish(saved)
		deliverEmail.mockRejectedValueOnce(new MailLimitError()).mockRejectedValueOnce(Error('timeout'))
		expect(await sendNext(saved.id)).toBe('limited')
		expect(await sendNext(saved.id)).toBe('review')
		expect(await sendNext(saved.id)).toBe('complete')
		expect(deliverEmail.mock.calls[0][0].idempotencyKey).toBe(
			deliverEmail.mock.calls[1][0].idempotencyKey,
		)
	})
	it('verifies signed events, deduplicates and retains suppression after late delivery', async () => {
		await pool.query(
			"insert into newsletter_subscribers(email,token,confirmed_at) values ('a@example.org',gen_random_uuid(),now())",
		)
		function post(type: string, offset = 0, bad = false) {
			const payload = JSON.stringify({
				type,
				created_at: new Date().toISOString(),
				data: { to: ['A@example.org'], email_id: 'message', bounce: { type: 'Permanent' } },
			})
			const timestamp = String(Math.floor(Date.now() / 1000) + offset)
			const signature = createHmac('sha256', 'test-secret')
				.update([type, timestamp, payload].join('.'))
				.digest('base64')
			return receive(
				new Request('https://example.org/', {
					method: 'POST',
					body: payload,
					headers: {
						'svix-id': type,
						'svix-timestamp': timestamp,
						'svix-signature': bad ? 'bad' : `v1,${signature}`,
					},
				}),
			)
		}
		expect((await post('email.bounced', -1000)).status).toBe(400)
		expect((await post('email.bounced', 0, true)).status).toBe(400)
		expect((await overview()).audience).toBe(1)
		for (const type of ['email.bounced', 'email.bounced', 'email.delivered'])
			expect((await post(type)).status).toBe(204)
		expect((await overview()).audience).toBe(0)
		expect((await pool.query('select * from newsletter_events')).rowCount).toBe(2)
	})

	it('paginates equal timestamps without leaking tokens or skipping readers', async () => {
		await pool.query(
			"insert into newsletter_subscribers(email,token) select n||'@example.org',gen_random_uuid() from generate_series(1,26) n",
		)
		const first = await subscribers({ q: '', status: 'pending' })
		const second = await subscribers({ q: '', status: 'pending', after: first.next ?? undefined })
		expect(first.rows).toHaveLength(25)
		expect(second.next).toBeNull()
		expect(new Set([...first.rows, ...second.rows].map((r) => r.id)).size).toBe(26)
	})
})
