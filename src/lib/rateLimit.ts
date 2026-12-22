'use server'

import { sql } from 'drizzle-orm'
import { db } from '#/db/index.ts'
import { takeLimit } from '#/db/limits.ts'
import { privateKey } from './abuse.server'

export async function checkRateLimit(key: string, limit: number, windowSeconds: number) {
	const { rows } = await db.execute<{ success: boolean }>(
		sql`select ${takeLimit(key, limit, windowSeconds)} as success`,
	)
	return rows[0]
}

export function buildRateLimitKey(prefix: string, identifier: string): string {
	return `${prefix}:${privateKey(identifier)}`
}
