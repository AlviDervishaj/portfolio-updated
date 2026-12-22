# shunger.dev

Alvi Dervishaj’s portfolio, project archive and blog. Built with TanStack Start, React, Tailwind CSS, Drizzle and PostgreSQL.

## Local setup

Use Node 24 and Bun. Run `bun install --frozen-lockfile`. Copy `.env.example` to `.env.local` on a new checkout and supply development credentials. Use a separate development database. Check the target before running migrations.

- `bun run dev` starts Vite.
- `bun run check` runs Biome. Run `bun run tsc --noEmit` for TypeScript.
- `bun run test` runs Vitest. For the database suites, point both `COMMENTS_TEST_DATABASE_URL` and `NEWSLETTER_TEST_DATABASE_URL` at a disposable PostgreSQL database named `portfolio_test` on localhost or 127.0.0.1. The suites create and remove separate schemas.
- `bun run build` generates the Nitro server. Run `node --env-file=.env.local .output/server/index.mjs` for a local production preview.

See [admin access](docs/admin-access.md) for owner verification and setup.

## Design and content

Edit the site identity in `src/constants/user.ts`, projects in `src/constants/projects.ts`, and copy in `src/locales`. The default ICEMAN theme uses a 135° gradient from #09344A to #050C17 at 74% with #66C5E6 accents. Saved light and system preferences take precedence. The palette lives in `src/styles.css`. Space Grotesk is bundled under the [SIL Open Font License](src/fonts/Space-Grotesk-LICENSE.txt).

## Operations

- Apply versioned migrations with `bun run db:migrate` against a direct database URL before rolling out the app. Test on an isolated branch first. Schema push alone omits the SQL functions in [migration 0001](drizzle/0001_postgres_limits.sql). For an existing schema without Drizzle history, reconcile the baseline before running migrations.
- PostgreSQL enforces fixed windows for comments, reactions, newsletter requests and views. The view check and published post increment commit together. Contact, authentication and outbound mail use rolling windows with transaction-scoped locks under READ COMMITTED. No scheduled cleanup is required.
- Cut over all writers together. Existing counters from the old service do not transfer. Check recent mail usage and allow for the previous 24 hours of sends before enabling the new mail budget. Keep old credentials until production checks and the rollback window are complete. See [monthly costs](docs/monthly-costs.md).
- Contact forms reuse a request ID until edited or sent. Newsletter confirmation retries use a key tied to the pending subscription. Delivery deduplication depends on Resend’s key retention. Comment IDs protect retries of the same submission. Reloading the page starts a fresh form.
- Preview links are reused until revoked. Revoke a link before generating a replacement.
- Umami loads only when both public settings are present. Social previews use the local fonts and bundled resvg WebAssembly. Check `/api/og?title=Portfolio` for a 1200 × 630 PNG after deployment.

### Turnstile activation

Create or reuse one Managed widget in [Cloudflare Turnstile](https://dash.cloudflare.com/?to=/:account/turnstile) for the canonical hostname of `VITE_APP_URL`. Redirect alternate domains to that origin. Use a separate widget for staging. The verifier checks the exact hostname and action, and rejects dummy testing results.

Set `VITE_TURNSTILE_SITE_KEY` before building, then configure the server-only `TURNSTILE_SECRET_KEY` and `TURNSTILE_ENABLED=true` on the same deployment. Never expose the secret through a VITE variable. Rebuild and redeploy. No DNS changes are required.

Test registration, verification resend, password-reset request, contact and newsletter subscription. A request without a token must fail before consuming a PostgreSQL reservation. Existing sign-in and emailed confirmation links remain challenge-free. If a CSP is configured, allow https://challenges.cloudflare.com for scripts and frames.

When enabled, missing keys or a Cloudflare outage block protected submissions. The widget loads on submit. A retry gets a fresh challenge while an unchanged contact submission keeps its request ID. Set `TURNSTILE_ENABLED=false` and redeploy to deliberately disable challenges while retaining the application limits. Unconfigured environments default to disabled.
