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
import { VerificationEmail } from '#/emails/VerificationEmail'
import { env } from '#/env.ts'
import { sendEmail } from '#/lib/email.ts'
import { isAdminUser } from '#/server/adminAccess.server'
import { clientIP, privateKey, reserve, type WindowLimit } from './abuse.server'
import { notifyAccount } from './accountNotifications.server'
import { authOptions } from './authOptions.server'
import { verifyChallenge } from './turnstile.server'

// The profile email is read-only. Dash identifies the edited user in its authenticated payload.
const previousEmails = new WeakMap<object, { id: string; email: string }>()

export const auth = betterAuth({
	...authOptions(process.env),
	baseURL: env.BETTER_AUTH_URL,
	trustedOrigins: [env.BETTER_AUTH_URL, env.VITE_APP_URL],
	secret: env.BETTER_AUTH_SECRET,
	database: drizzleAdapter(db, { provider: 'pg', schema }),
	databaseHooks: {
		user: {
			update: {
				before: async (data, ctx) => {
					if (ctx?.path !== '/dash/update-user' || typeof data.email !== 'string') return
					if (!('payload' in ctx.context)) return
					const payload = ctx.context.payload as { userId?: string } | undefined
					if (!payload?.userId) return
					const previous = await ctx.context.internalAdapter.findUserById(payload.userId)
					if (previous && previous.email.toLowerCase() !== data.email.toLowerCase())
						previousEmails.set(ctx, previous)
				},
				after: async (user, ctx) => {
					if (!ctx) return
					const previous = previousEmails.get(ctx)
					previousEmails.delete(ctx)
					if (previous?.id === user.id && previous.email.toLowerCase() !== user.email.toLowerCase())
						await notifyAccount('email', previous.email, `${user.id}:${user.updatedAt.getTime()}`)
				},
			},
		},
	},
	hooks: {
		after: createAuthMiddleware(async (ctx) => {
			if (ctx.path !== '/change-password') return
			const result = ctx.context.returned
			if (result && typeof result === 'object' && 'user' in result && ctx.context.session)
				await notifyAccount('password', ctx.context.session.user.email, crypto.randomUUID())
		}),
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
		onPasswordReset: async ({ user }) => notifyAccount('password', user.email, crypto.randomUUID()),
		sendResetPassword: async ({ user, url }) => {
			if (!user.email) {
				return
			}

			await sendEmail({
				sender: 'site',
				to: user.email,
				recovery: true,
				subject: 'Reset your password',
				react: createElement(PasswordResetEmail, { resetUrl: url }),
			})
		},
	},
	emailVerification: {
		sendOnSignUp: true,
		afterEmailVerification: async (user) => notifyAccount('welcome', user.email, user.id),
		sendVerificationEmail: async ({ user, url }) => {
			await sendEmail({
				sender: 'site',
				to: user.email,
				subject: 'Verify your email',
				react: createElement(VerificationEmail, { url }),
			})
		},
	},
	plugins: [
		dash(),
		customSession(async ({ user, session }) => ({ user, session, isAdmin: isAdminUser(user) })),
		tanstackStartCookies(),
	],
})
