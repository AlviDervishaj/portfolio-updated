import { EmailLayout } from './EmailLayout'

export function VerificationEmail({ url }: { url: string }) {
	return (
		<EmailLayout
			category="Account"
			title="Verify your email"
			preview="Verify your address to comment and react on shunger.dev."
			action={{ label: 'Verify email', href: url }}
			note="If you didn’t create an account or request this email, you can ignore it."
		>
			Confirm this email address to comment and react to posts on shunger.dev. This link expires in
			one hour.
		</EmailLayout>
	)
}
