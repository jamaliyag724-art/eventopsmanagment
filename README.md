# Utsav — event operations management

Academic / portfolio SaaS project. Utsav uses TanStack Start, React, TypeScript, Tailwind, Prisma 7, Neon PostgreSQL, Better Auth and Vercel. The original brand, public pages and images are retained. The active operational modules now use server functions and organization-scoped PostgreSQL records instead of demo arrays.

**No paid email service, payment processor, paid AI API or external file storage is required.** Billing is explicitly simulated. Existing provider usage limits still apply: check Neon/Vercel quotas and do not enable paid plans. Do not use this academic demo for sensitive customer or financial information.

## Run on Windows or macOS

1. Install Node.js 24, then open the extracted folder (the folder containing package.json) in VS Code.
2. Open a terminal in that folder.
   ```sh
   node -v
   npm ci
   npm run db:generate
   npm run typecheck
   npm test
   ```
3. Keep your old private .env backup. Create .env from .env.example if you have none. On PowerShell: `Copy-Item .env.example .env`; on Mac: `cp .env.example .env`. Do not overwrite an existing .env unless backed up.
4. Set the real Neon pooled DATABASE_URL, direct DIRECT_URL, existing BETTER_AUTH_SECRET and correct BETTER_AUTH_URL. Local URL is the one Vite prints (normally http://localhost:8080); production URL is https://utsav-alpha-one.vercel.app. Never place database strings in VITE_* variables, Git or chat. Retain the existing auth secret to avoid invalidating sessions.
5. **Before migrating, snapshot/backup your database and use an isolated Neon branch or disposable database first.** Confirm both URLs point to the same database/branch. The new migration is additive (new models/columns), and the previous initial migration is unmodified.
   ```sh
   npx prisma migrate status
   npm run db:migrate:deploy
   npx prisma migrate status
   npm run dev
   ```
   Do not run migrate reset or db push on existing live data. If migrate status reports drift or missing migration history, stop and investigate; do not blindly baseline.
6. Run `npm run build` after installing native dependencies for your own operating system.

## Deployment (Vercel)

- Use existing project and repository. Apply the updated project files on a separate branch first; preserve .git and .env in your existing clone.
- Configure Node 24 and existing environment variables in Vercel (Production and separate Preview DB if used). Never use production credentials in a Preview environment connected to a different branch.
- Apply migration to target branch with the direct PostgreSQL URL from a trusted machine. Do not run migrations automatically from untrusted pull requests.
- Commit after verification, push a branch, inspect preview and test, and merge after approval. Existing GitHub → Vercel workflow remains unchanged.
- Visit /api/health (reports connection only; not a complete readiness test).

## Features and deliberate limitations

| Area | Implementation |
| --- | --- |
| Authentication | Better Auth email/password, 12-character minimum, signed session, organization membership checked against data, sign-out, change password |
| Organization | real workspace selection, owner/admin/manager/member, invitation ID copy & acceptance, role management/removal |
| Events, planning | stored event records, edit/cancel, task CRUD & assignment, task status, audit activity |
| Workshops | workshop CRUD and registration records with capacity checks |
| Vendors & sponsors | directories and event engagements/sponsorships |
| Finance | INR budgets, expense lifecycle; records only, never initiates payment |
| Workforce | people and shift assignments with conflict checks |
| Venues/resources | venue and resource inventories, booking capacity and overlap checks |
| Live operations | incidents; no real-time push infrastructure |
| Documents | private demo file storage in PostgreSQL; PDF, PNG, JPEG, max 1 MiB/file and 20 MiB/workspace; download and removal |
| Insights & reports | database-derived metrics, deterministic alerts, charts, CSV exports (no AI API) |
| Platform admin | account/org suspension, enquiry inbox, simulated billing, optional traffic aggregates |
| Billing | FREE/TEAM/STUDIO plan selection with simulated history; no card data, no charges, no differing entitlements |
| SEO | canonical URL, Open Graph, sitemap, robots, noindex protected routes, removed blocking startup overlay |
| Traffic | optional approximate aggregate public page views; disabled by default; not unique visitors |
| Security | server authorization, validation, scoped lookups/CRUD, security headers, CSRF middleware, audit logs, session revocation, bounded demo uploads |

**Important limitations:** The user explicitly requested no email infrastructure. Email ownership is not verified, automated password reset and email delivery are disabled; invitation codes must be shared privately, and only with demo accounts. Do not use real customer data. Better Auth's in-memory rate limit and contact per-email bound are not distributed abuse protection. Document signatures are basic checks, not malware scanning. PostgreSQL byte storage is a limited demo substitute, not production object storage. Role enforcement is server-side for operational records; no database row-level security is configured. The payment workflow is a simulation only, not an accounting or commercial billing service. No external independent security assessment, real database end-to-end testing, browser deployment verification or load test has been completed.

## Enable platform administrator

First register your personal test account normally. In your authorized Neon SQL Editor, on the intended **test** branch, use your actual registered admin email in place of the placeholder:

```sql
UPDATE "user"
SET "platformRole" = 'PLATFORM_ADMIN'
WHERE email = 'your-admin-email@example.test';
```

Sign out/in, then navigate to /admin. Ordinary users cannot assign platform administrator privileges via the UI. The admin can view registered identities, but never passwords. Administrative rights are distinct from workspace roles. Keep platform admin access limited.

## Optional traffic counters

Set both UTSAV_ENABLE_TRAFFIC and VITE_UTSAV_ENABLE_TRAFFIC to true, then rebuild if you wish to count approximate public page loads. They default to false to limit database use. No tracking cookies or visitor IDs are stored by this counter. Bots/repeats may increase the numbers; it is not a unique visitor or remotely verified traffic report. Search Console indexing and webmaster verification are separate manual actions; no claim of actual ranking or traffic growth is made. If changing the production URL, update canonical/OG URL constants and public/sitemap.xml + public/robots.txt.

See [verification checklist](docs/VERIFICATION.md) and [change summary](docs/CHANGES.md).
