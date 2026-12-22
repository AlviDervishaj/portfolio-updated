import { sql } from 'drizzle-orm'

export function takeLimit(key: string, limit: number, windowSeconds: number) {
	return sql<boolean>`take_rate_limit(${key}, ${limit}, ${windowSeconds})`
}
