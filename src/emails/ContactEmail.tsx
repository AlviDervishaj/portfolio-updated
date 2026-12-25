import { EmailLayout, linkStyle } from './EmailLayout'

type ContactEmailProps = {
	senderName: string
	senderEmail: string
	subject: string
	message: string
}

export function ContactEmail({ senderName, senderEmail, subject, message }: ContactEmailProps) {
	return (
		<EmailLayout
			category="Contact form"
			title={subject}
			preview="New message from the shunger.dev contact form."
			note="Sent through shunger.dev. The sender supplied this reply address."
		>
			<strong>{senderName}</strong>
			<br />
			<a style={linkStyle} href={`mailto:${encodeURIComponent(senderEmail).replace('%40', '@')}`}>
				{senderEmail}
			</a>
			<p
				style={{
					borderTop: '1px solid #203B4D',
					paddingTop: 22,
					margin: '22px 0 0',
					whiteSpace: 'pre-wrap',
				}}
			>
				{message}
			</p>
		</EmailLayout>
	)
}
