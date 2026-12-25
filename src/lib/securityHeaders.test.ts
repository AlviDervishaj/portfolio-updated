// @vitest-environment node
import { expect, it } from 'vitest'
import { documentPolicy, protectResponse } from './securityHeaders.server'

it('restricts scripts to the document nonce and approved origins', () => {
	const nonce = crypto.randomUUID().replaceAll('-', '')
	const policy = documentPolicy(nonce, 'https://cloud.umami.is/path')
	expect(policy.split('; ').find((x) => x.startsWith('script-src '))).toBe(
		`script-src 'self' 'nonce-${nonce}' https://challenges.cloudflare.com https://cloud.umami.is`,
	)
	expect(policy).toContain("frame-ancestors 'none'")
	expect(policy).toContain("frame-src 'self' https://challenges.cloudflare.com")
	expect(() => documentPolicy("bad'")).toThrow()
})
it('keeps cookies and stricter referrer policy on redirects', () => {
	const original = new Response(null, {
		status: 302,
		headers: { Location: '/', 'Referrer-Policy': 'no-referrer' },
	})
	original.headers.append('Set-Cookie', 'a=1; HttpOnly')
	original.headers.append('Set-Cookie', 'b=2; HttpOnly')
	const { headers, status } = protectResponse(original)
	expect(status).toBe(302)
	expect(headers.getSetCookie()).toHaveLength(2)
	expect(headers.get('Referrer-Policy')).toBe('no-referrer')
	expect(headers.get('X-Frame-Options')).toBe('DENY')
	expect(headers.get('X-Content-Type-Options')).toBe('nosniff')
	expect(headers.get('Permissions-Policy')).toContain('camera=()')
})
