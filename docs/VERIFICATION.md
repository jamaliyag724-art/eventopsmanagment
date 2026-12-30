# Deployment and acceptance checklist

## Evidence from this delivery
- Node 24 and Prisma 7.10.1: schema formatted, validated and client generated successfully.
- TypeScript no-emit checked in the extracted source.
- Vitest: 45 passing tests including 28 route tests and 17 tenant/CSV metadata unit tests.
- Native production build attempted but blocked at Vite config loading by missing Linux Lightning CSS binary in the uploaded Mac dependency archive. A fresh installation on the target platform is required. No successful build is claimed.
- No live Neon credentials or Vercel session were used. Migration SQL was generated from the two schemas, not applied to any live database. No browser/UI or real DB end-to-end verification has been performed on this new version.
- Existing project files were modified in an isolated copy; no Git push, production deployment or database change.

## Test on a disposable Neon branch (required)
1. Back up original DB and record counts of user, organization, member, event and task. Apply migration, verify same counts and new empty tables/columns.
2. Create two organizations and separate test accounts. Create an event and task in A. Refresh, sign out and back in; verify persistence. Switch to B, verify A records do not appear. Try passing A's record ID with B's authenticated session using a test harness; reject. Repeat for document downloads and vendor/resource links.
3. Owner/admin creates invitation, copies private ID, recipient accepts using matching email. Test all roles, role changes, removal, revoked access and session isolation. Test suspended account and organization, including previously issued session cookies.
4. Run every CRUD module. Test invalid dates, oversized values, missing links, overlapping shifts/bookings, workshop capacity, incorrect expense transitions, locked approved/paid expenses, and permission denial. Check audit entries for writes.
5. Upload a small PDF/image and download. Try a >1 MiB file, mismatching MIME signature, anonymous access and another organization's ID; reject. Test deletion and quota.
6. Select simulated plan, refresh and verify history. Confirm no payment gateway, card fields, payment requests or emails are triggered. Test contact enquiry from public page and administrator status change.
7. Open /admin as ordinary user; deny. As authorized platform admin verify real user/org counts, enquiry records and suspension/restore. Confirm passwords are never returned.
8. Test all mobile/desktop layouts, keyboard navigation and form dialogs. Verify public pages, 404s, metadata, robots.txt and sitemap.xml. On the Vercel preview check network responses and timing; inspect logs for exceptions, DB timeouts and connection count.
9. Verify `npm ci`, `npm run db:validate`, `npm run db:generate`, `npm run typecheck`, `npm test`, `npm run build` with clean dependencies.
10. Only after the above, deploy to existing Vercel production branch and verify /api/health, sign-in, persistence and authorization again.

## Known follow-up for actual production use
Email verification/recovery, distributed abuse prevention, object storage with malware scanning, monitored backups/restore drills, pagination for legacy task/overview aggregates, full permission integration tests with real Postgres, session/security review, external penetration test, accessibility/performance measurements, formal privacy/legal review and observability. Preview deploy and test before commercial usage.
