'use server'

import { dash } from '@better-auth/infra'
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { customSession } from 'better-auth/plugins'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { createElement } from 'react'
import { db } from '#/db/index.ts'
import * as schema from '#/db/schema.ts'
import PasswordResetEmail from '#/emails/PasswordResetEmail.tsx'
import { env } from '#/env.ts'
import { sendEmail } from '#/lib/email.ts'
import { isAdminUser } from '#/server/adminAccess.server'
import { clientIP, privateKey, reserve, type WindowLimit } from './abuse.server'
import { authOptions } from './authOptions.server'
import { verifyChallenge } from './turnstile.server'

export const auth = betterAuth({
	...authOptions(process.env),
	baseURL: env.BETTER_AUTH_URL,
	trustedOrigins: [env.BETTER_AUTH_URL, env.VITE_APP_URL],
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'pg', schema }),
	hooks: {
		before: createAuthMiddleware(async (ctx) => {
			const signup = ctx.path === '/sign-up/email'
			const resend = ctx.path === '/send-verification-email'
			const reset = ctx.path === '/request-password-reset'
			if (!signup && !resend && !reset) return
			if (
				!(await verifyChallenge(
					signup ? 'signup' : reset ? 'reset' : 'resend',
					ctx.headers?.get('x-captcha-response'),
				))
			)
				throw new APIError('FORBIDDEN', { message: 'Security check failed. Please try again.' })
			const ip = privateKey(clientIP(ctx.headers ?? new Headers()))
			const email = privateKey(
				typeof ctx.body?.email === 'string' ? ctx.body.email.trim().toLowerCase() : '',
			)
			const limits: WindowLimit[] = signup
				? [
						[`signup:${ip}`, 5, 3600],
						['signup-hour', 20, 3600],
					]
				: [[`${ctx.path}:${ip}`, 10, 3600]]
			limits.push(
				[(reset ? 'reset:' : 'verify:') + email, 1, 60],
				[(reset ? 'reset-hour:' : 'verify-hour:') + email, 3, 3600],
			)
			if (!(await reserve(limits)).allowed)
				throw new APIError('TOO_MANY_REQUESTS', {
					message: 'Too many requests. Wait a minute before trying again.',
				})
		}),
	},
	emailAndPassword: {
		enabled: true,
		sendResetPassword: async ({ user, url }) => {
			if (!user.email) {
				return
			}

			await sendEmail({
				to: user.email,
				recovery: true,
				subject: 'Reset your password',
				react: createElement(PasswordResetEmail, { resetUrl: url }),
			})
		},
	},
	emailVerification: {
		sendOnSignUp: true,
		sendVerificationEmail: async ({ user, url }) => {
			await sendEmail({
				to: user.email,
				subject: 'Verify your email',
				react: createElement(
					'div',
					null,
					createElement(
						'p',
						null,
						'Verify your email address for shunger.dev. This link expires in 1 hour.',
					),
					createElement('a', { href: url }, 'Verify email'),
				),
			})
		},
	},
	plugins: [
		dash(),
		customSession(async ({ user, session }) => ({ user, session, isAdmin: isAdminUser(user) })),
		tanstackStartCookies(),
	],
})
