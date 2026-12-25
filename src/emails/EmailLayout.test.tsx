// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ContactEmail } from './ContactEmail'
import { NewsletterConfirmEmail } from './NewsletterConfirmEmail'
import { NewsletterWelcomeEmail } from './NewsletterWelcomeEmail'
import PasswordResetEmail from './PasswordResetEmail'
import { VerificationEmail } from './VerificationEmail'

const url = 'https://example.invalid/action?token=sample&next=blog'
it.each([
	['verification', <VerificationEmail key="verify" url={url} />],
	['reset', <PasswordResetEmail key="reset" resetUrl={url} />],
	['subscription', <NewsletterConfirmEmail key="confirm" confirmUrl={url} />],
] as const)('preserves the %s action in the button and fallback', (_, email) => {
	const html = renderToStaticMarkup(email)
	expect(html).toContain('#66C5E6')
	expect(html.split(`href="${url.replace('&', '&amp;')}"`)).toHaveLength(3)
})
it('keeps unsubscribe separate from the blog link', () => {
	const html = renderToStaticMarkup(<NewsletterWelcomeEmail unsubscribeUrl={url} />)
	expect(html).toContain('href="https://www.shunger.dev/blog"')
	expect(html).toContain(`href="${url.replace('&', '&amp;')}"`)
})
it('escapes contact details and preserves line breaks', () => {
	const html = renderToStaticMarkup(
		<ContactEmail
			senderName="Test"
			senderEmail="a+b@example.com"
			message={'Hello\n<script>bad</script>'}
			subject="<img/>"
		/>,
	)
	expect(html).toContain('mailto:a%2Bb@example.com')
	expect(html).toContain('Hello\n&lt;script&gt;')
	expect(html).not.toContain('<img')
})
