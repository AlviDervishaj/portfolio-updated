import { useState } from 'react'
import { Button } from '#/components/ui/button.tsx'
import { useTurnstile } from '#/components/useTurnstile'
import { authClient } from '#/lib/auth-client.ts'

export function EmailVerification({ callbackURL = '/settings/profile' }: { callbackURL?: string }) {
	const check = useTurnstile('resend')
	const { data: session } = authClient.useSession()
	const [pending, setPending] = useState(false)
	const [message, setMessage] = useState('')
	if (!session?.user) return null
	if (session.user.emailVerified) return <p>Email verified.</p>

	async function sendVerification() {
		if (!session?.user || pending) return
		setPending(true)
		setMessage('')
		try {
			const result = await authClient.sendVerificationEmail({
				...(await check.authOptions()),
				email: session.user.email,
				callbackURL: new URL(callbackURL, window.location.origin).href,
			})
			setMessage(
				result.error
					? result.error.status === 429
						? 'Please wait before requesting another link.'
						: (result.error.message ?? 'Could not send verification email.')
					: 'Verification requested. Check your inbox, or try again if no email arrives.',
			)
		} catch {
			setMessage('Could not send verification email. Please try again.')
		} finally {
			setPending(false)
		}
	}

	return (
		<div id="verify-email" className="mt-6 rounded-xl border border-acid-border bg-acid-dim p-5">
			<h3 className="font-display text-lg">Verify your email</h3>
			<p className="my-3 text-sm leading-relaxed text-muted-foreground">
				Check your inbox to unlock comments and reactions. You can still save articles. If you just
				signed up, wait a minute before requesting another link.
			</p>
			{check.widget}
			<Button onClick={sendVerification} disabled={pending}>
				{pending ? 'Sending…' : 'Verify email'}
			</Button>
			<output className="block">{message}</output>
		</div>
	)
}
