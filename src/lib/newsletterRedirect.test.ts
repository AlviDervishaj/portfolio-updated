import { expect, it, vi } from 'vitest'
import { newsletterRedirect } from './newsletterRedirect'

const token = crypto.randomUUID()
it.each([
	'',
	'?token=bad',
	`?token=${token}&token=${token}`,
])('rejects malformed query %s', async (q) => {
	const run = vi.fn()
	const res = await newsletterRedirect(new Request(`https://example.org/${q}`), 'confirmed', run)
	expect(res.headers.get('location')).toBe('/?newsletter=invalid')
	expect(run).not.toHaveBeenCalled()
})
it.each(['confirmed', 'unsubscribed'] as const)('handles %s safely', async (status) => {
	const req = new Request(`https://example.org/?token=${token}`)
	for (const [result, expected] of [
		[true, status],
		[false, 'invalid'],
		[null, 'unavailable'],
	] as const) {
		const res = await newsletterRedirect(req, status, async () => {
			if (result === null) throw Error()
			return result
		})
		expect(res.headers.get('location')).toBe(`/?newsletter=${expected}`)
		expect(res.headers.get('cache-control')).toBe('no-store')
	}
})
