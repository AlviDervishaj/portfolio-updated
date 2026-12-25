import { EmailLayout, linkStyle } from './EmailLayout'
export function CampaignEmail({
	subject,
	body,
	unsubscribeUrl,
}: {
	subject: string
	body: string
	unsubscribeUrl?: string
}) {
	return (
		<EmailLayout
			category="Newsletter"
			title={subject}
			preview={body.slice(0, 96)}
			note={
				unsubscribeUrl ? (
					<a style={linkStyle} href={unsubscribeUrl}>
						Unsubscribe from the newsletter
					</a>
				) : (
					'Preview only · No subscription changes'
				)
			}
		>
			<span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{body}</span>
		</EmailLayout>
	)
}
