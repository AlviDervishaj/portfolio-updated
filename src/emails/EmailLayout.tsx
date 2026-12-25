import type { ReactNode } from 'react'

type Props = {
	category: string
	title: string
	preview: string
	children: ReactNode
	action?: { label: string; href: string }
	note?: ReactNode
}

export const linkStyle = { color: '#A0E6FF', textDecoration: 'underline' }
const label = {
	fontFamily: 'Menlo, Consolas, monospace',
	fontSize: 12,
	letterSpacing: '1.5px',
	color: '#FFFFFF',
}

// Gmail on iOS can invert text while retaining a CSS gradient. Pair the two
// blend modes only in Gmail and keep the action button outside the blend.
const gmailStyles = `
 u + .shunger-mail .gmail-screen { background:#000; mix-blend-mode:screen; }
 u + .shunger-mail .gmail-difference { background:#000; mix-blend-mode:difference; }
 u + .shunger-mail .gmail-difference a { color:inherit !important; }
`
function ReadableText({ children }: { children: ReactNode }) {
	return (
		<div className="gmail-screen">
			<div className="gmail-difference" style={{ color: '#FFFFFF' }}>
				{children}
			</div>
		</div>
	)
}
const panel = { backgroundColor: '#091B2B', backgroundImage: 'linear-gradient(#091B2B,#091B2B)' }

export function EmailLayout({ category, title, preview, children, action, note }: Props) {
	return (
		<html lang="en">
			<head>
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<meta name="color-scheme" content="dark" />
				<meta name="supported-color-schemes" content="dark" />
				<title>{title}</title>
				<style>{gmailStyles}</style>
			</head>
			<body
				className="shunger-mail"
				style={{
					margin: 0,
					backgroundColor: '#050C17',
					color: '#FFFFFF',
					fontFamily: 'Arial, Helvetica, sans-serif',
				}}
			>
				<div style={{ display: 'none', maxHeight: 0, overflow: 'hidden' }}>{preview}</div>
				<table
					role="presentation"
					width="100%"
					cellPadding={0}
					cellSpacing={0}
					style={{ backgroundColor: '#050C17' }}
				>
					<tbody>
						<tr>
							<td align="center" style={{ padding: '32px 12px' }}>
								<table
									role="presentation"
									width="100%"
									cellPadding={0}
									cellSpacing={0}
									style={{
										maxWidth: 560,
										tableLayout: 'fixed',
										backgroundColor: '#091B2B',
										border: '1px solid #203B4D',
										borderTop: '3px solid #66C5E6',
										textAlign: 'left',
									}}
								>
									<tbody>
										<tr>
											<td
												style={{
													padding: '26px 7% 30px',
													backgroundColor: '#09344A',
													backgroundImage: 'linear-gradient(135deg, #09344A, #050C17 74%)',
												}}
											>
												<ReadableText>
													<div
														style={{
															fontSize: 24,
															lineHeight: '30px',
															fontWeight: 700,
															letterSpacing: '-0.5px',
															color: '#FFFFFF',
														}}
													>
														shunger<span>.dev</span>
													</div>
													<p style={{ ...label, margin: '30px 0 10px' }}>
														{category.toUpperCase()}
													</p>
													<h1
														style={{
															fontSize: 28,
															lineHeight: '34px',
															letterSpacing: '-0.7px',
															margin: 0,
															color: '#FFFFFF',
															overflowWrap: 'anywhere',
														}}
													>
														{title}
													</h1>
												</ReadableText>
											</td>
										</tr>
										<tr>
											<td
												style={{
													...panel,
													padding: '28px 7%',
													color: '#FFFFFF',
													fontSize: 17,
													lineHeight: '27px',
													overflowWrap: 'anywhere',
												}}
											>
												<ReadableText>{children}</ReadableText>
												{action && (
													<>
														<div style={{ margin: '26px 0' }}>
															<a
																href={action.href}
																style={{
																	display: 'inline-block',
																	backgroundColor: '#66C5E6',
																	border: '1px solid #66C5E6',
																	padding: '13px 20px',
																	color: '#050C17',
																	fontWeight: 700,
																	fontSize: 15,
																	lineHeight: '22px',
																	textDecoration: 'none',
																}}
															>
																{action.label} →
															</a>
														</div>
														<ReadableText>
															<div style={{ fontSize: 15, lineHeight: '22px', color: '#FFFFFF' }}>
																If the button doesn’t work, copy this link into your browser.
															</div>
															<a
																href={action.href}
																style={{
																	...linkStyle,
																	display: 'block',
																	fontSize: 14,
																	lineHeight: '22px',
																	wordBreak: 'break-all',
																	marginTop: 6,
																}}
															>
																{action.href}
															</a>
														</ReadableText>
													</>
												)}
											</td>
										</tr>
										{note && (
											<tr>
												<td
													style={{
														...panel,
														borderTop: '1px solid #335369',
														padding: '20px 7%',
														fontSize: 14,
														lineHeight: '22px',
														color: '#FFFFFF',
													}}
												>
													<ReadableText>{note}</ReadableText>
												</td>
											</tr>
										)}
									</tbody>
								</table>
							</td>
						</tr>
					</tbody>
				</table>
			</body>
		</html>
	)
}
