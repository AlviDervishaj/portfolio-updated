import { EmailLayout, linkStyle } from './EmailLayout'

export function NewsletterWelcomeEmail({ unsubscribeUrl }: { unsubscribeUrl: string }) {
	return (
		<EmailLayout
			category="Newsletter"
			title="You’re on the list."
			preview="Thanks for subscribing to shunger.dev."
			note={
				<a href={unsubscribeUrl} style={linkStyle}>
					Unsubscribe from the newsletter
				</a>
			}
		>
			Thanks for subscribing. I’ll email you when I publish a new post. In the meantime,{' '}
			<a href="https://www.shunger.dev/blog" style={linkStyle}>
				browse the blog
			</a>{' '}
			for notes on TypeScript and building for the web.
		</EmailLayout>
	)
}
