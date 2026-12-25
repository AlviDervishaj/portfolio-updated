import { EmailLayout } from './EmailLayout'

export default function PasswordResetEmail({ resetUrl }: { resetUrl: string }) {
	return (
		<EmailLayout
			category="Account security"
			title="Reset your password"
			preview="Your password reset link expires in one hour."
			action={{ label: 'Reset password', href: resetUrl }}
			note="Didn’t request a reset? Ignore this email. Your password will stay the same."
		>
			Use this private link to choose a new password for your shunger.dev account. It expires in one
			hour.
		</EmailLayout>
	)
}
