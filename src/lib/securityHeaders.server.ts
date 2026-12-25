export function documentPolicy(nonce: string, analyticsUrl?: string) {
	if (!/^[a-zA-Z0-9_-]{32,}$/.test(nonce)) throw Error('Invalid document nonce')
	const analytics = analyticsUrl ? new URL(analyticsUrl).origin : ''
	const challenge = 'https://challenges.cloudflare.com'
	return [
		"default-src 'self'",
		"base-uri 'none'",
		"object-src 'none'",
		"frame-ancestors 'none'",
		"form-action 'self'",
		`script-src 'self' 'nonce-${nonce}' ${challenge} ${analytics}`.trim(),
		"script-src-attr 'none'",
		"style-src 'self' 'unsafe-inline'",
		"img-src 'self' data: blob: https:",
		"font-src 'self' data:",
		`frame-src 'self' ${challenge}`,
		`connect-src 'self' ${challenge} https://*.r2.cloudflarestorage.com https://kv.better-auth.com https://dash.better-auth.com https://*.umami.is ${analytics}`.trim(),
		"worker-src 'self' blob:",
	].join('; ')
}
export function protectResponse(response: Response) {
	const headers = new Headers(response.headers)
	headers.set('X-Content-Type-Options', 'nosniff')
	headers.set('X-Frame-Options', 'DENY')
	if (!headers.has('Referrer-Policy'))
		headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
	headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()')
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers,
	})
}
