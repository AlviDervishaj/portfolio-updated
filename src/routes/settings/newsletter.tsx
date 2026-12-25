import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { NewsletterSignup } from '#/components/NewsletterSignup'
import { optOut, preferences } from '#/server/preferences'

export const Route = createFileRoute('/settings/newsletter')({
	headers: () => ({ 'Cache-Control': 'private, no-store' }),
	loader: () => preferences(),
	component: Preferences,
})
function Preferences() {
	const [reader, setReader] = useState<Awaited<ReturnType<typeof preferences>>>(
		Route.useLoaderData(),
	)
	const [busy, setBusy] = useState(false)
	const [error, setError] = useState(false)
	async function stop() {
		setBusy(true)
		try {
			await optOut()
			setReader(await preferences())
			setError(false)
		} catch {
			setError(true)
		} finally {
			setBusy(false)
		}
	}
	return (
		<section className="min-w-0 space-y-6 border border-line-strong p-6">
			<h1 className="font-display text-3xl">Newsletter</h1>
			{reader ? (
				<>
					<p className="break-all text-muted-foreground">{reader.email}</p>
					<p aria-live="polite" className="text-acid">
						{reader.status}
					</p>
					{reader.status === 'Off' ? (
						<NewsletterSignup fixedEmail={reader.email} />
					) : (
						<button type="button" className="acid-btn" disabled={busy} onClick={stop}>
							{reader.status === 'Subscribed' ? 'Unsubscribe' : 'Cancel signup'}
						</button>
					)}
				</>
			) : (
				<p>Verify your email to manage your subscription.</p>
			)}
			{error && <p role="alert">Couldn’t update your preferences. Please refresh and try again.</p>}
		</section>
	)
}
