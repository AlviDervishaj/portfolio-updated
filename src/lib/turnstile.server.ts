import { env } from '#/env'

export type ChallengeAction = 'signup' | 'reset' | 'resend' | 'contact' | 'newsletter'

export async function verifyChallenge(action: ChallengeAction, token?: string | null) {
	if (env.TURNSTILE_ENABLED !== 'true') return true
	if (
		!token?.trim() ||
		token.length > 2048 ||
		!env.TURNSTILE_SECRET_KEY ||
		!env.VITE_TURNSTILE_SITE_KEY
	)
		return false
	const hostname = new URL(env.VITE_APP_URL).hostname
	const body = JSON.stringify({
		secret: env.TURNSTILE_SECRET_KEY,
		response: token,
		idempotency_key: crypto.randomUUID(),
	})
	for (let attempt = 0; attempt < 2; attempt++) {
		try {
			const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body,
				signal: AbortSignal.timeout(4000),
				redirect: 'error',
			})
			if (result.status >= 500) continue
			if (!result.ok) return false
			const data = await result.json()
			return (
				!data.metadata?.result_with_testing_key &&
				data.success === true &&
				data.action === action &&
				data.hostname === hostname
			)
		} catch {
			// Retry transport failures once with the same Siteverify idempotency key.
		}
	}
	return false
}
