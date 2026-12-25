// Opt-in for the 0002 release only. Ordinary builds never connect to the database.
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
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
try {
	await connection.connect()
	await connection.query("set lock_timeout='5s'")
	await connection.query("select pg_advisory_lock(hashtext('newsletter-release'))")
	const opts = { migrationsFolder: 'drizzle' }
	const files = readMigrationFiles(opts)
	if (files.length !== 3 || files[2].folderMillis !== 1798223780082)
		throw Error('Unexpected migration set')
	const { rows } = await connection.query(
		'select created_at from drizzle.__drizzle_migrations order by created_at',
	)
	if (
		rows.length < 2 ||
		rows.length > 3 ||
		rows.some((row, i) => Number(row.created_at) !== files[i].folderMillis)
	)
		throw Error('Reconcile Drizzle baseline before release')
	await migrate(drizzle(connection), opts)
	await connection.query(
		'select d.provider_id,c.revision,e.kind,s.address_hash from newsletter_deliveries d,newsletter_campaigns c,newsletter_events e,newsletter_suppressions s limit 0',
	)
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
	console.error('Newsletter release stopped', error.code ?? 'check migration baseline and target')
	process.exitCode = 1
} finally {
	await connection.end()
}
