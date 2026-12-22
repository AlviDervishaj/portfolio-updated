# Admin access

Admin endpoints require a signed-in account whose ID matches `ADMIN_USER_ID`, whose email matches `ADMIN_EMAIL`, and whose email is verified. A missing account ID disables admin access. Public signup never grants admin rights by email alone.

Before deploying this change:

1. Confirm the existing owner account ID in the auth provider/database. Set that exact ID as the server-only `ADMIN_USER_ID` in the deployment environment; keep `ADMIN_EMAIL` set to the owner's mailbox. Do not use a replacement account merely because it claims that email.
2. Deploy the verification flow and sign in with the existing account. Ordinary sign-in still works before verification; admin access requires verification.
3. Open **Settings → Profile → Verify email**. The owner opens the link in their mailbox within one hour. Return to the site and sign in again if verification status has not refreshed.
4. Confirm the profile shows **Email verified**, then check admin posts, tags, moderation, and draft previews.

The local environment pins the existing account. Deployment environment configuration and owner mailbox verification are separate steps. Never set `email_verified` manually to bypass ownership verification. Better Auth logs delivery failures; if no message arrives, retry the profile action and inspect the auth/email logs.
