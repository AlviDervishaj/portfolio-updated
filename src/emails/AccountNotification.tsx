import { EmailLayout, linkStyle } from './EmailLayout'

export const subjects = {
	welcome: 'Welcome to shunger.dev',
	password: 'Your password was changed',
	email: 'Your email address was changed',
}
export type AccountEvent = keyof typeof subjects

export function AccountNotification({ event, site }: { event: AccountEvent; site: string }) {
	const title = subjects[event]
	if (event === 'welcome')
		return (
			<EmailLayout
				category="Account verified"
				title={title}
				preview="You can now comment and react to posts."
				note="You’re receiving this because you verified your account. This doesn’t subscribe you to the newsletter."
			>
				Your email is verified. You can now join the discussion and react to posts.{' '}
				<a style={linkStyle} href={new URL('/blog', site).href}>
					Explore the blog
				</a>
				.
			</EmailLayout>
		)
	const password = event === 'password'
	return (
		<EmailLayout
			category="Account security"
			title={title}
			preview={
				password
					? 'Your shunger.dev password has been updated.'
					: 'Your previous email is no longer used for sign-in.'
			}
			note="If you made this change, no further action is needed."
		>
			{password ? (
				<>
					Your shunger.dev password has changed. If this wasn’t you,{' '}
					<a style={linkStyle} href={new URL('/forgot-password', site).href}>
						reset your password
					</a>{' '}
					immediately.
				</>
			) : (
				<>
					The sign-in address for your shunger.dev account has changed. We sent this alert to your
					previous address. If you didn’t request the change,{' '}
					<a style={linkStyle} href={new URL('/contact', site).href}>
						contact me
					</a>{' '}
					immediately.
				</>
			)}
		</EmailLayout>
	)
}
