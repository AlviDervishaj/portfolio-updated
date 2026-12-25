import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

export const env = createEnv({
	server: {
		TURNSTILE_ENABLED: z.enum(['true', 'false']).optional(),
		TURNSTILE_SECRET_KEY: z.string().trim().min(1).optional(),
		BETTER_AUTH_API_KEY: z.string().min(10),
		BETTER_AUTH_SECRET: z.string().min(32),
		BETTER_AUTH_URL: z.url(),
		ADMIN_EMAIL: z.email(),
		ADMIN_USER_ID: z.string().min(1).optional(),
		DATABASE_URL: z.url(),
		RESEND_WEBHOOK_SECRET: z.string().startsWith('whsec_').optional(),
		NEWSLETTER_PUBLISH_ENABLED: z.enum(['true', 'false']).optional(),
		RESEND_API_KEY: z.string().startsWith('re_'),
		CLOUDFLARE_R2_ACCESS_KEY_ID: z.string().min(1),
		CLOUDFLARE_R2_SECRET_ACCESS_KEY: z.string().min(1),
		CLOUDFLARE_R2_ACCOUNT_ID: z.string().min(1),
		CLOUDFLARE_R2_BUCKET_NAME: z.string().min(1),
		CLOUDFLARE_R2_PUBLIC_URL: z.url(),
	},

	clientPrefix: 'VITE_',

	client: {
		VITE_TURNSTILE_SITE_KEY: z.string().trim().min(1).optional(),
		VITE_APP_URL: z.url(),
		VITE_UMAMI_URL: z.url().optional(),
		VITE_UMAMI_WEBSITE_ID: z.string().min(1).optional(),
		VITE_CLOUDFLARE_IMAGES_URL: z.url().optional(),
	},

	runtimeEnv: {
		TURNSTILE_ENABLED: process.env.TURNSTILE_ENABLED,
		TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY,
		VITE_TURNSTILE_SITE_KEY: import.meta.env.VITE_TURNSTILE_SITE_KEY,
		BETTER_AUTH_API_KEY: process.env.BETTER_AUTH_API_KEY,
		BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
		BETTER_AUTH_URL: process.env.BETTER_AUTH_URL,
		DATABASE_URL: process.env.DATABASE_URL,
		ADMIN_EMAIL: process.env.ADMIN_EMAIL,
		ADMIN_USER_ID: process.env.ADMIN_USER_ID,
		RESEND_WEBHOOK_SECRET: process.env.RESEND_WEBHOOK_SECRET,
		NEWSLETTER_PUBLISH_ENABLED: process.env.NEWSLETTER_PUBLISH_ENABLED,
		RESEND_API_KEY: process.env.RESEND_API_KEY,
		CLOUDFLARE_R2_ACCESS_KEY_ID: process.env.CLOUDFLARE_R2_ACCESS_KEY_ID,
		CLOUDFLARE_R2_SECRET_ACCESS_KEY: process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY,
		CLOUDFLARE_R2_ACCOUNT_ID: process.env.CLOUDFLARE_R2_ACCOUNT_ID,
		CLOUDFLARE_R2_BUCKET_NAME: process.env.CLOUDFLARE_R2_BUCKET_NAME,
		CLOUDFLARE_R2_PUBLIC_URL: process.env.CLOUDFLARE_R2_PUBLIC_URL,

		VITE_APP_URL: import.meta.env.VITE_APP_URL,
		VITE_UMAMI_URL: import.meta.env.VITE_UMAMI_URL,
		VITE_UMAMI_WEBSITE_ID: import.meta.env.VITE_UMAMI_WEBSITE_ID,
		VITE_CLOUDFLARE_IMAGES_URL: import.meta.env.VITE_CLOUDFLARE_IMAGES_URL,
	},

	emptyStringAsUndefined: true,

	onValidationError(issues) {
		throw new Error(`Invalid environment variables:\n${JSON.stringify(issues, null, 2)}`)
	},
})
