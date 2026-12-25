// Opt-in for the 0002 release only. Ordinary builds never connect to the database.
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { drizzle } from 'drizzle-orm/node-postgres'
import { sql } from 'drizzle-orm'
import pg from 'pg'

if (process.env.NEWSLETTER_SCHEMA_RELEASE !== '0002') process.exit(0)
const url = new URL(process.env.DATABASE_URL)
const local = url.hostname === '127.0.0.1' && url.pathname === '/portfolio_test'
if (!local) {
	if (
		process.env.VERCEL_ENV !== 'production' ||
		!url.hostname.endsWith('.neon.tech') ||
		new URL(process.env.VITE_APP_URL).hostname !== 'www.shunger.dev'
	)
		throw Error('Unexpected release target')
	url.hostname = url.hostname.replace('-pooler.', '.')
}
const connection = new pg.Client({ connectionString: url.href, connectionTimeoutMillis: 12000 })
let step = 'connect'
try {
	await connection.connect()
	await connection.query("set lock_timeout='5s'")
	await connection.query("select pg_advisory_lock(hashtext('newsletter-release'))")
	const opts = { migrationsFolder: 'drizzle' }
	const files = readMigrationFiles(opts)
	if (files.length !== 3 || files[2].folderMillis !== 1798223780082)
		throw Error('Unexpected migration set')
	step = 'verify dependencies'
	await connection.query(`select id,email,token,confirmed_at,unsubscribed_at,created_at,updated_at,
 'public.reserve_rate_limits(jsonb,uuid)'::regprocedure,
 'public.take_rate_limit(text,integer,integer)'::regprocedure
 from public.newsletter_subscribers limit 0`)
	const release = files[2]
	const database = drizzle(connection)
	step = 'inspect existing ledger'
	await database.transaction(async (tx) => {
		const { rows } = await tx.execute(
			sql`select hash,created_at from drizzle.__drizzle_migrations order by created_at`,
		)
		console.log(
			'Newsletter baseline',
			rows.map((row) => Number(row.created_at)),
		)
		// Older installations can start their ledger after a schema push. Never replay
		// historical migrations or backfill their hashes. Only apply this additive file.
		if (
			rows.some(
				(row) =>
					!Number.isSafeInteger(Number(row.created_at)) ||
					Number(row.created_at) > release.folderMillis,
			)
		)
			throw Error('Unexpected newer migration')
		const recorded = rows.find((row) => Number(row.created_at) === release.folderMillis)
		if (recorded && recorded.hash !== release.hash) throw Error('Newsletter checksum mismatch')
		if (!recorded) {
			step = 'apply 0002'
			for (const statement of release.sql) await tx.execute(sql.raw(statement))
			await tx.execute(
				sql`insert into drizzle.__drizzle_migrations(hash,created_at) values(${release.hash},${release.folderMillis})`,
			)
		}
		step = 'verify newsletter tables'
		await tx.execute(
			sql`select d.provider_id,c.revision,e.kind,s.address_hash from newsletter_deliveries d,newsletter_campaigns c,newsletter_events e,newsletter_suppressions s limit 0`,
		)
	})
	step = 'inventory'
	console.log('Newsletter schema verified')
	if (process.env.NEWSLETTER_AUDIT_ADDRESS) {
		const result = await connection.query(
			`with fixture as (select id from "user" where email=$1 and id<>$2)
 select (select count(*) from fixture) as test_users,
 (select count(*) from comments where author_id in (select id from fixture)) as comments,
 (select count(*) from reactions where user_identifier in (select 'user:'||id from fixture)) as reactions,
 (select count(*) from saved_posts where user_id in (select id from fixture)) as saved,
 (select count(*) from newsletter_subscribers where email=$1 and confirmed_at is not null and unsubscribed_at is null) as active`,
			[process.env.NEWSLETTER_AUDIT_ADDRESS, process.env.ADMIN_USER_ID],
		)
		console.log('Read-only test inventory', JSON.stringify(result.rows[0]))
	}
} catch (error) {
	console.error(
		'Newsletter release stopped',
		step,
		error.cause?.code ?? error.code ?? 'check migration baseline and target',
	)
	process.exitCode = 1
} finally {
	await connection.end()
}
