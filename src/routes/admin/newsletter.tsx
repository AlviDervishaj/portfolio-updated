import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import {
	advanceCampaign,
	editDraft,
	freezeDraft,
	listCampaigns,
	listReaders,
	previewDraft,
	renderDraft,
} from '#/server/campaigns'

export const Route = createFileRoute('/admin/newsletter')({
	headers: () => ({ 'Cache-Control': 'private, no-store' }),
	loader: () => listCampaigns(),
	component: Newsletter,
})
const field =
	'min-w-0 rounded-none border border-line-strong bg-background p-3 text-foreground focus:border-acid'
const button = 'border border-line-strong px-4 py-3 text-sm hover:border-acid disabled:opacity-50'
const sections = ['Subscribers', 'Campaigns', 'Composer', 'Delivery'] as const
type Tab = (typeof sections)[number]
type Filter = Parameters<typeof listReaders>[0]['data']
const initial: Filter = { q: '', status: 'all' }
const empty = { id: '', revision: 0, subject: '', body: '' }
function Newsletter() {
	const [data, setData] = useState<Awaited<ReturnType<typeof listCampaigns>>>(Route.useLoaderData())
	const [tab, setTab] = useState<Tab>('Campaigns')
	const [draft, setDraft] = useState(empty)
	const [dirty, setDirty] = useState(false)
	const [busy, setBusy] = useState(false)
	const [message, setMessage] = useState('')
	const [filter, setFilter] = useState(initial)
	const [page, setPage] = useState<Awaited<ReturnType<typeof listReaders>>>()
	const [preview, setPreview] = useState('')
	const [mobile, setMobile] = useState(false)
	async function run(action: () => Promise<string>) {
		if (busy) return
		setMessage('')
		setBusy(true)
		try {
			setMessage(await action())
		} catch {
			setMessage(
				'Couldn’t finish that request. Refresh before retrying. Check the draft revision and delivery limits.',
			)
		} finally {
			setBusy(false)
		}
	}
	async function readers(input: Filter) {
		setPage(await listReaders({ data: input }))
		setFilter(input)
		return ''
	}
	function open(next: typeof empty) {
		if (dirty && !window.confirm('Discard unsaved changes?')) return
		setDraft({ ...next, id: next.id || crypto.randomUUID() })
		setDirty(false)
		setTab('Composer')
		setPreview('')
		setMessage('')
	}
	async function update() {
		const saved = await editDraft({ data: draft })
		setDraft(saved)
		setDirty(false)
		setData(await listCampaigns())
		return 'Draft saved.'
	}
	const ready = draft.revision > 0 && !dirty
	return (
		<section className="space-y-8">
			<header className="flex flex-wrap items-center justify-between gap-4">
				<div>
					<p className="font-mono text-xs uppercase tracking-widest text-acid">
						{data.audience} eligible readers
					</p>
					<h1 className="font-display text-4xl font-bold">Newsletter</h1>
				</div>
				<button type="button" className="acid-btn" disabled={busy} onClick={() => open(empty)}>
					New draft
				</button>
			</header>
			<nav aria-label="Newsletter sections" className="flex flex-wrap gap-2">
				{sections.map((name) => (
					<button
						key={name}
						type="button"
						disabled={busy}
						className={tab === name ? 'acid-btn' : button}
						aria-pressed={tab === name}
						onClick={() => {
							setMessage('')
							setTab(name)
							if (name === 'Subscribers') void run(() => readers(initial))
							if (name === 'Composer' && !draft.id) open(empty)
						}}
					>
						{name}
					</button>
				))}
			</nav>
			<output className="block text-acid">{busy ? 'Working…' : message}</output>
			{tab === 'Subscribers' && (
				<>
					<form
						className="flex flex-wrap gap-3"
						onSubmit={(e) => {
							e.preventDefault()
							void run(() => readers({ ...filter, after: undefined }))
						}}
					>
						<input
							type="search"
							className={field}
							aria-label="Subscriber email"
							placeholder="Search email"
							maxLength={254}
							value={filter.q}
							onChange={(e) => {
								setFilter({ ...filter, q: e.target.value })
								setPage(undefined)
							}}
						/>
						<select
							aria-label="Subscription status"
							className={field}
							value={filter.status}
							onChange={(e) => {
								setFilter({ ...filter, status: e.target.value as Filter['status'] })
								setPage(undefined)
							}}
						>
							{['all', 'active', 'pending', 'unsubscribed'].map((v) => (
								<option key={v}>{v}</option>
							))}
						</select>
						<button className={button} disabled={busy} type="submit">
							Search
						</button>
					</form>
					{page?.rows.length === 0 && <p>No matching readers.</p>}
					{page?.rows.map((r) => (
						<article key={r.id} className="space-y-2 border-t border-line-strong py-4">
							<strong className="break-all">{r.email}</strong>
							<p className="text-acid">
								{r.unsubscribedAt ? 'Unsubscribed' : r.confirmedAt ? 'Active' : 'Pending'}
							</p>
							<p className="text-sm text-muted-foreground">
								Joined {r.createdAt.toISOString().slice(0, 10)} · Confirmed{' '}
								{r.confirmedAt?.toISOString().slice(0, 10) ?? '—'} · Left{' '}
								{r.unsubscribedAt?.toISOString().slice(0, 10) ?? '—'}
							</p>
						</article>
					))}
					{page?.next && (
						<button
							type="button"
							className={button}
							disabled={busy}
							onClick={() => run(() => readers({ ...filter, after: page.next ?? undefined }))}
						>
							Next 25 →
						</button>
					)}
				</>
			)}
			{tab === 'Composer' && (
				<fieldset disabled={busy} className="grid min-w-0 gap-5">
					<label className="grid gap-2">
						Subject
						<input
							className={field}
							maxLength={120}
							value={draft.subject}
							onChange={(e) => {
								setDirty(true)
								setPreview('')
								setDraft({ ...draft, subject: e.target.value })
							}}
						/>
					</label>
					<label className="grid gap-2">
						Message
						<textarea
							className={field}
							rows={10}
							maxLength={12000}
							value={draft.body}
							onChange={(e) => {
								setDirty(true)
								setPreview('')
								setDraft({ ...draft, body: e.target.value })
							}}
						/>
					</label>
					<div className="flex flex-wrap gap-3">
						<button
							type="button"
							className="acid-btn"
							disabled={!draft.body.trim() || !draft.subject.trim()}
							onClick={() => run(update)}
						>
							Save draft
						</button>
						<button
							type="button"
							className={button}
							disabled={!ready}
							onClick={() =>
								run(async () => {
									setPreview(await renderDraft({ data: draft }))
									return ''
								})
							}
						>
							Preview
						</button>
						<button
							type="button"
							className={button}
							disabled={!ready}
							onClick={() =>
								run(async () => {
									await previewDraft({ data: draft })
									return 'Test requested for your verified admin email.'
								})
							}
						>
							Send test to me
						</button>
						<button
							type="button"
							className={button}
							disabled={!ready || !data.enabled || !data.audience}
							onClick={() =>
								run(async () => {
									if (
										!window.confirm(
											`Freeze “${draft.subject}” and queue the current audience (about ${data.audience} readers)? Sending is a separate step.`,
										)
									)
										return ''
									await freezeDraft({ data: draft })
									setDraft(empty)
									setPreview('')
									setTab('Campaigns')
									setData(await listCampaigns())
									return 'Audience queued. Send in batches from Campaigns.'
								})
							}
						>
							Queue publication
						</button>
					</div>
					{preview && (
						<>
							<button className={button} type="button" onClick={() => setMobile(!mobile)}>
								{mobile ? 'Desktop' : 'Mobile'} preview
							</button>
							<iframe
								sandbox=""
								title="Newsletter preview"
								className="mx-auto h-[600px] max-w-full"
								width={mobile ? 375 : 760}
								srcDoc={preview}
							/>
						</>
					)}
				</fieldset>
			)}
			{tab === 'Delivery' && (
				<>
					<p>Campaign events recorded by Resend</p>
					<div className="grid gap-4 sm:grid-cols-3">
						{['delivered', 'bounced', 'complained'].map((kind) => (
							<div className="border border-line-strong p-5" key={kind}>
								<strong className="block text-3xl text-acid">
									{data.stats.find((x) => x.kind === `email.${kind}`)?.n ?? 0}
								</strong>
								{kind}
							</div>
						))}
					</div>
					<p>
						Review uncertain sends in Resend before taking further action. Complaints and permanent
						bounces exclude an address from future campaigns.
					</p>
				</>
			)}
			{tab === 'Campaigns' && (
				<>
					{!data.drafts.length && <p>No campaigns yet. Start with a new draft.</p>}
					{data.drafts.map((item) => {
						const counts = data.counts.filter((x) => x.id === item.id)
						return (
							<article key={item.id} className="space-y-3 border-t border-line-strong py-5">
								<p className="font-mono text-xs uppercase text-acid">
									{item.publishedAt ? 'Publication' : 'Draft'} · Revision {item.revision}
								</p>
								<h2 className="break-words font-display text-2xl">{item.subject}</h2>
								{!item.publishedAt ? (
									<button
										type="button"
										className={button}
										disabled={busy}
										onClick={() => open(item)}
									>
										Edit draft
									</button>
								) : (
									<>
										<p>{counts.map((x) => `${x.n} ${x.state}`).join(' · ') || 'Empty audience'}</p>
										{counts.some((x) => x.state === 'queued') && (
											<button
												type="button"
												className={button}
												disabled={busy || !data.enabled}
												onClick={() =>
													run(async () => {
														if (
															!window.confirm(
																`Send “${item.subject}” to up to five queued readers now?`,
															)
														)
															return ''
														let outcome = 'Paused after five recipients.'
														for (let i = 0; i < 5; i++) {
															const result = await advanceCampaign({ data: { id: item.id } })
															if (result !== 'sent' && result !== 'skipped') {
																outcome = `Batch stopped · ${result}`
																break
															}
														}
														setData(await listCampaigns())
														return outcome
													})
												}
											>
												Send next batch
											</button>
										)}
									</>
								)}
							</article>
						)
					})}
				</>
			)}
			{!data.enabled && (
				<p className="text-sm text-muted-foreground">
					Publishing is off. Verify the webhook and sending budget before enabling campaigns.
				</p>
			)}
		</section>
	)
}
