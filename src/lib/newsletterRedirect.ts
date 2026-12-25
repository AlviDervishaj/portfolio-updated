import { z } from 'zod'

export async function newsletterRedirect(
	request: Request,
	success: 'confirmed' | 'unsubscribed',
	run: (token: string) => Promise<boolean>,
) {
	const tokens = new URL(request.url).searchParams.getAll('token')
	let status = 'invalid'
	if (tokens.length === 1 && z.uuid().safeParse(tokens[0]).success) {
		try {
			if (await run(tokens[0])) status = success
		} catch {
			status = 'unavailable'
		}
	}
	return new Response(null, {
		status: 302,
		headers: {
			Location: `/?newsletter=${status}`,
			'Cache-Control': 'no-store',
			'Referrer-Policy': 'no-referrer',
			'X-Robots-Tag': 'noindex',
		},
	})
}
