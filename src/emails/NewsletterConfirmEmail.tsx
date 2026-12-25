import { EmailLayout } from './EmailLayout'

export function NewsletterConfirmEmail({ confirmUrl }: { confirmUrl: string }) {
	return (
		<EmailLayout
			category="Newsletter"
			title="Confirm your subscription"
			preview="One more step to get new posts in your inbox."
			action={{ label: 'Confirm subscription', href: confirmUrl }}
			note="If you didn’t sign up, ignore this email. You won’t be subscribed."
		>
			Confirm your address to get my latest posts about TypeScript, full-stack development and
			building for the web.
		</EmailLayout>
	)
}
