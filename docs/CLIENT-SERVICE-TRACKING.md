# Utsav V6.1 — service delivery tracking

## Scope

Once a customer-approved request becomes a planning event, the requested service
categories become an agency checklist. They are not automatically confirmed,
booked, paid or assigned. Services excluded from the agreed scope can be marked Not in scope (with a customer-facing explanation) and are not counted in delivery progress. The approved proposal remains the scope and price of
record. An existing V6 converted request can initialize its plan exactly once
from Client requests.

The agency can record the delivery state (Pending, Sourcing, Confirmed, In
progress, Completed, Blocked, Not in scope), an optional target date, a customer-facing note
and an optional existing event-vendor engagement. The Vendors workspace
continues to manage real vendor contacts, engagement states and costs. If an
engagement is linked, it must belong to the same event and organization and
be confirmed/completed before marking a service confirmed/in progress/completed.
An unassigned service may be handled in-house; the operator is responsible for
accurate status. Linked engagements are internal, and a milestone does not
create, charge or confirm an external booking. Recheck the plan if an engagement
changes or is removed.

The customer can view status, target date, last update and the note for their
own converted event. They do not receive internal vendor contacts, names,
engagement IDs or costs. Updates are intentionally agency-reported, not an
independent booking verification. The plan is read-only when an event is cancelled.
Customer-visible notes must never contain private information. A cancelled or
modified engagement may require the agency to correct a milestone.

## Deployment

1. Keep the existing V6 feature flag enabled. Apply migration
   `20270102120000_client_service_tracking` using Prisma on an isolated
   environment first. This adds one table, one enum and indexes/foreign keys;
   there is no destructive schema change or backfill.
2. Verify existing V6 records still work, then merge and deploy the PR.
3. Once production migration is applied and confirmed, set server-only
   `UTSAV_ENABLE_SERVICE_TRACKING=true` in the Vercel Production environment,
   redeploy and test with the existing test customer/event. Until enabled,
   V6 does not access the new table and remains unchanged.
4. In /app/clients open a converted test event, initialize the plan if it was
   converted before enablement, and check that service states start Pending.
   Create/confirm a test event-vendor engagement in Vendors, link it to a service,
   publish a status and customer-facing update, and check the customer portal
   from a separate account. Confirm there are no internal vendor details there.
5. Test a second workspace/customer, refresh and stale edits. Turning off the
   feature flag hides the new plan without deleting records.

## Verification

Run the normal build and test commands, including real disposable local
PostgreSQL tests with `UTSAV_TEST_DB_URL`. Never use production for automated tests.
Tests cover tenant and customer scope, unrelated event engagements, duplicate
initialization, unconfirmed vendors, optimistic concurrency, privacy, cancelled
events and feature gating. Payments, contracts, availability checks and external
vendor confirmation are future work.
