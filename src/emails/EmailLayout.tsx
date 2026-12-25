import type { ReactNode } from 'react'

type Props = {
	category: string
	title: string
	preview: string
	children: ReactNode
	action?: { label: string; href: string }
	note?: ReactNode
}

export const linkStyle = { color: '#66C5E6', textDecoration: 'underline' }
const label = {
	fontFamily: 'Menlo, Consolas, monospace',
	fontSize: 11,
	letterSpacing: '1.5px',
	color: '#A7C5D5',
}

export function EmailLayout({ category, title, preview, children, action, note }: Props) {
	return (
		<html lang="en">
			<head>
				<meta name="viewport" content="width=device-width, initial-scale=1" />
				<title>{title}</title>
			</head>
			<body
				style={{
					margin: 0,
					backgroundColor: '#050C17',
					color: '#ECF9FF',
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
												<div
													style={{
														fontSize: 19,
														fontWeight: 700,
														letterSpacing: '-0.5px',
														color: '#ECF9FF',
													}}
												>
													shunger<span style={{ color: '#66C5E6' }}>.dev</span>
												</div>
												<p style={{ ...label, margin: '36px 0 10px', color: '#66C5E6' }}>
													{category.toUpperCase()}
												</p>
												<h1
													style={{
														fontSize: 28,
														lineHeight: '34px',
														letterSpacing: '-0.7px',
														margin: 0,
														color: '#ECF9FF',
														overflowWrap: 'anywhere',
													}}
												>
													{title}
												</h1>
											</td>
										</tr>
										<tr>
											<td
												style={{
													padding: '28px 7%',
													color: '#D6EAF4',
													fontSize: 16,
													lineHeight: '25px',
													overflowWrap: 'anywhere',
												}}
											>
												{children}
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
																	lineHeight: '20px',
																	textDecoration: 'none',
																}}
															>
																{action.label} →
															</a>
														</div>
														<div style={{ fontSize: 13, lineHeight: '20px', color: '#A7C5D5' }}>
															If the button doesn’t work, copy this link into your browser.
														</div>
														<a
															href={action.href}
															style={{
																...linkStyle,
																display: 'block',
																fontSize: 13,
																lineHeight: '20px',
																wordBreak: 'break-all',
																marginTop: 6,
															}}
														>
															{action.href}
														</a>
													</>
												)}
											</td>
										</tr>
										{note && (
											<tr>
												<td
													style={{
														borderTop: '1px solid #203B4D',
														padding: '20px 7%',
														fontSize: 14,
														lineHeight: '22px',
														color: '#A7C5D5',
													}}
												>
													{note}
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
