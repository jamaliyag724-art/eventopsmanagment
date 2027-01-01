# Utsav V6 — managed event request pilot

Utsav supports two distinct accounts/workflows: the existing event-agency workspace and a customer portal. Customer sign-up does not create an organization or grant membership. Requests travel to the specific agency that published its intake link; there is no public vendor marketplace or ticketing feature.

## Deployment (safe rollout)
1. Deploy the branch to a preview linked to a **disposable or separate staging** PostgreSQL database. Back up production and check existing migration history before making a production change.
2. With the intended database configured via `DIRECT_URL` (or `DATABASE_URL`), run `npm run db:migrate:deploy`. Migration `20270101180000_client_workflow` creates the three new tables and their indexes, foreign keys and enums. It does not rewrite existing customer, workspace, event or payment data. Do not run a reset or db push against production.
3. Set the server-only Vercel environment variable `UTSAV_ENABLE_CLIENT_WORKFLOW=true` and redeploy. The default is off, so an unmigrated deployment leaves existing operations available.
4. As an agency workspace owner/admin, visit `/app/clients`, click Open intake and copy the request link. Share that link with customers. Closing intake stops new requests without hiding existing ones.
5. Optional: set `UTSAV_MANAGED_AGENCY_SLUG` to the slug from your agency's copied link so the generic `/client` page accepts requests for that agency. Verify the name before submitting. Do not point production at a test agency.
6. Verify the flow with two separate customer accounts and two independent workspaces. In production, verify email delivery, recovery, operator identity, privacy and retention, and service contracts before collecting real event information. No provider credentials are included here.

## Workflow
- Customer submits event type, dates/times (IST), city, estimated guest count, target budget in INR, requested services, optional venue, phone and notes.
- Agency starts review and prepares an itemized proposal including taxes, fees, scope and expiration. Only the active organization's owner/admin/manager can see or operate client records. Owners/admins control intake.
- Customer requests revisions or approves the latest, unexpired version, with explicit above-budget confirmation. Proposals are immutable except for decision/status; superseded versions remain in history.
- Operator converts the approved request into exactly one planning event. Approved proposal total sets the event's planning budget; it is not revenue, an invoice, a paid amount, or vendor spending. Client sees event status, not internal costs, staff or vendor contact details.
- All state changes have audit entries. Concurrent transitions and conversion use serializable transactions. Users cannot approve another customer's proposal or operate on another organization. Intake has a daily per-account request limit.

## Verification
- `npm run db:validate && npm run db:generate && npm run typecheck`
- `npm test -- --maxWorkers=1 --no-file-parallelism`
- For real PostgreSQL tests, set `UTSAV_TEST_DB_URL` to a **disposable localhost** database with migrations applied. Run `npm test -- src/test/client-workflow-db.test.ts --maxWorkers=1`. Tests seed unique temporary fixtures and clean them up. Do not use production databases.
- `VERCEL=1 npm run build`
- Smoke tests: request/quote/revise/approve/convert, second user cannot see the request, second workspace cannot act, closed intake rejects new requests, duplicate conversion creates exactly one event. Sign out and check no private data is available.

## Boundaries / next work
This release is a managed-service workflow pilot, not a claim that Utsav already fulfills real-world events. An agency must source and confirm vendors, availability and delivery. Payment gateway, genuine invoices, vendor assignment/availability, client-facing timeline and notifications, cancellation/refund rules and contracts are later milestones. The existing demo billing is not used for paid transactions. Recovery and Google sign-in depend on the previously configured authentication providers. Before offering paid services, complete operator/business readiness review and use verified contact details.

Rollback: set `UTSAV_ENABLE_CLIENT_WORKFLOW=false` and redeploy. Preserve the new records; the additive migration need not be reversed.
