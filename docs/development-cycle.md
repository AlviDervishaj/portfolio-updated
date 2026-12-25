# Portfolio development cycle

Planning baseline · Junior Assistant #34 · main at 2f940e1

## Release order

1. Capture the #45 baseline before edits. Fix #35 and the stale sitemap in #46 first. Check #14 and #36 independently so provider delays do not hold up local work.
2. Review #37 while building #38 and #39 on the existing subscriber table.
3. Build #40 and #41 before #42. Keep publishing disabled until suppression, quotas and interruption recovery pass. Drafting can ship independently.
4. Run #43–46 against the release candidate. Repeat relevant checks on every change. Complete #47 after the final smoke tests.

## Work and acceptance checks

### #35 Newsletter feedback and unsubscribe experience

Update both newsletter routes, server results and the home signup component. Validate malformed links before calling the server. Redirect without the token to a focused ICEMAN status panel for confirmed, unsubscribed, invalid or temporarily unavailable. Offer the existing double opt-in form after unsubscribe. Keep old URLs working.

**Acceptance** — Check new, repeated, missing, malformed and rotated links. Valid replay keeps the same outcome and sends no duplicate. A stale unsubscribe cannot cancel a fresh subscription. No secrets in redirects or analytics. Test refresh, back, keyboard and mobile.

### #14 Complete Turnstile verification

Use existing task #14. Cover signup, reset, resend, contact and newsletter with mocked Siteverify in DEV. Distinguish a transport retry with the same idempotency key from a separate submission reusing a consumed token.

**Acceptance** — Check action, hostname, missing and expired proofs, service failure and replay. Record live acceptance and rejection separately using an authorized test submission. No second write or message. Never store proof values.

### #36 Verify Forge sending infrastructure

Read the Resend domain and existing delivery details. Compare the verified mail record with actual transport evidence. Use a provider routing indicator or headers from an authorized test if needed. Keep existing DNS intact.

**Acceptance** — Record DNS verification and sending route separately. If routing is unclear, leave this open with evidence and a next check. No repeated sends or DNS resets.

### #37 Publish personal Now page

Review the draft below, confirm details with Alvi and update src/routes/now.tsx and src/locales/en.json. Reuse the heading, attribution and date styling.

**Acceptance** — The page has approved first-person content and an accurate update date. No placeholder, invented activities or stale metadata. Check narrow and wide layouts.

### #38 Manage newsletter subscribers in Admin

Add a server-authorized Admin route using the existing subscriber table. Show email, status, signup, confirmation and opt-out dates. Add bounded search, status filters and cursor pagination. Derive unsubscribed before confirmed.

**Acceptance** — Test anonymous, non-admin and admin requests directly. Only admins receive rows. Check empty lists, equal timestamps and page boundaries. Never serialize tokens. No manual opt-in override.

### #39 Manage newsletter preferences in Settings

Read the verified address from the server session. Show pending, subscribed or unsubscribed. Reuse double opt-in, challenge and throttling for signup. Provide authenticated opt-out scoped to that address. Keep anonymous email links working.

**Acceptance** — Test unverified users, email changes, repeated clicks and another account. No client-selected target. Changing an account email never transfers newsletter consent.

### #40 Compose, preview and test newsletter drafts

Add admin-only draft creation, editing and saving with revision checks. Render escaped content with the shared ICEMAN email layout and personal sender. Preview the same output with inert test links. Restrict test sends to the verified admin and reserve quota.

**Acceptance** — Check stale saves, unsafe markup, empty input, long text, dark mode and narrow screens. A test cannot send to the audience or change subscription status. Use a fake mail transport on DEV.

### #41 Monitor Resend delivery and suppress failed addresses

Verify signed webhook bodies with the installed SDK and a server-only secret. Store minimal event IDs, provider message IDs, times and outcomes. Deduplicate retries and handle out-of-order events. Surface delivery, hard bounce and complaint counts in Admin.

**Acceptance** — Reject invalid signatures and stale requests. Test duplicate and reordered fixtures. Suppress hard bounces and complaints from newsletter sends without changing account auth. No raw payloads in logs. Verify provider configuration separately.

### #42 Publish newsletters with bounded, retry-safe delivery

Freeze a draft revision and eligible audience at explicit admin confirmation. Add a unique campaign and subscriber delivery row, record consent generation and recheck consent and suppression before each send. Claim small batches atomically. Use stable provider keys, pause and resume manually.

**Acceptance** — Test double publish, overlapping workers, opt-out during delivery, quota exhaustion, timeouts and resume. Reconcile uncertain sends before retry outside provider deduplication. One recipient per message with a working unsubscribe link. No live campaign as part of testing.

### #43 Audit security and production boundaries

Review session checks, admin mutations, request validation, rate limits, signed events, token handling, dependency alerts and client bundle secrets. Trace DEV versus production credentials and database targets without printing values.

**Acceptance** — Add regression tests for confirmed findings. Document severity and remediation. Check access controls with fixtures and isolated accounts. Resolve high-risk findings before release.

### #44 Audit accessibility and mobile UX

Walk navigation, forms, article discussion, account settings, admin and newsletter states with keyboard, zoom, reduced motion and screen reader checks. Measure ICEMAN contrast and inspect visible focus and error announcements.

**Acceptance** — Verify no keyboard traps or clipped controls at 320, 390 and 1280 pixels. Record checks performed, unresolved issues and any unavailable assistive technology. Retest fixes.

### #45 Audit performance and operating costs

Capture a production-build baseline for home, blog, long post and admin. Compare three mobile runs per public route, JS transfer, images, requests, query counts and unnecessary database wakeups. Fix measured regressions.

**Acceptance** — Record before and after medians under identical conditions. Check admin code stays off public routes. Report quota usage and remaining risks. No paid upgrades, polling loop or new infrastructure.

### #46 Audit SEO and correct sitemap discovery

Correct public/robots.txt to point to https://www.shunger.dev/api/sitemap. Check sitemap, RSS, canonical URLs, Open Graph previews, structured data and indexing directives on rendered pages.

**Acceptance** — Parse XML and JSON-LD. Verify one canonical per public page, published posts only, no private or token URLs in feeds, and no indexing of previews, auth or private screens. Recheck the live host after deployment.

### #47 Review production test data and clean up safely

Inventory only known dummy records, related comments, reactions, contact submissions and newsletter state. Identify dependencies and distinguish real user content. Prepare a scoped dry run and recovery plan.

**Acceptance** — Keep the recently resubscribed dummy address active by default. Review exact deletion scope with the owner before destructive cleanup. Compare counts afterwards, rerun the dry run and retain non-sensitive evidence.

## Development and release checklist

- Read the Junior task and logs, start it and work on a focused branch. Record the current behavior and a regression test first. Use additive migrations and exercise them on a fresh database and a previously migrated copy. Check that a second migration run is a no-op.
- Use DEV credentials and intercepted mail. Set both `NEWSLETTER_TEST_DATABASE_URL` and `COMMENTS_TEST_DATABASE_URL` to a disposable local `portfolio_test` database. Check the test summary for skipped suites. Never point these variables at Neon production.
- Run `bun run test`, `bunx tsc --noEmit`, `bun run check`, `bun run build` and `git diff --check`. Exercise the changed paths with `bun dev` and the integrated browser. Save results and limitations in Junior.
- Target $0 incremental spend. Reuse PostgreSQL, Resend, Turnstile and the existing UI. Check actual quota headroom before enabling sends. Keep the existing shared 80/90 daily mail thresholds in src/lib/email.ts. Add a smaller campaign allowance that preserves transactional capacity and respects daily and monthly provider limits. Stop when budget is unknown or exhausted.
- Review the diff and preview before merging. Keep production secrets in Vercel. Verify the deployed commit and production alias, then smoke-test public pages, redirects and protected routes. Record deployment separately from DEV results.
- If sending misbehaves, pause publishing first, retain delivery history and reconcile outstanding attempts. Restore the previous deployment if needed. Keep additive schema changes compatible with rollback. Never replay the whole audience.
