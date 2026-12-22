// @vitest-environment node
import { expect, it } from 'vitest'
import { handleOgRequest } from './og.server'

it('renders concurrent social previews at the expected PNG size', async () => {
	const images = await Promise.all(
		['page', 'article'].map((type) =>
			handleOgRequest(new Request(`http://localhost/api/og?type=${type}`)),
		),
	)
	for (const image of images) {
		expect(image.headers.get('content-type')).toBe('image/png')
		const bytes = Buffer.from(await image.arrayBuffer())
		expect(bytes.subarray(1, 4).toString()).toBe('PNG')
		expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630])
	}
})
