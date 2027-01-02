# V6.3 — UTSAV managed event operations

One operational organization is selected by the server-side UTSAV_MANAGED_AGENCY_SLUG.
Production and any deployment with a configured managed agency always enforce managed mode, even when the previous UTSAV_MANAGED_MODE flag is false or absent. Public signup goes to the customer portal. Only members
explicitly approved by a platform administrator for that organization can access /app
or any tenant server function. Legacy memberships alone are not authorization.
All Better Auth organization endpoints are disabled in managed mode (including create,
set-active, invitation acceptance, and role changes). Session activation is handled
by a verified server function which selects only the approved organization. Staff
approval and revocation are audit-logged; platform administration is a separate role.
Old organizations, memberships, and data remain in the database.

## Rollout (do in order)

1. Apply the additive Prisma migration before deploying this version.
2. Configure UTSAV_MANAGED_AGENCY_SLUG to the existing intake-enabled UTSAV slug.
   Do not create or move an organization. A missing slug fails closed; customers
   cannot create a workspace and operators cannot enter until configured.
3. Deploy, sign in to /admin and select Event management in the sidebar. Use
   Approve my management access if the platform administrator is also acting as
   an event operator, then Manage client requests. Approve genuine UTSAV team
   accounts only. Admin or manager is required to manage client requests.
4. Retain the V6, V6.1, and V6.2 flags. There is no production legacy access
   override; UTSAV_MANAGED_MODE=false cannot reenable customer workspaces.
5. Test distinct customer and staff accounts; direct org API calls and /app access
   must fail for an unapproved customer even with a legacy owner membership.
   Verify the existing client request, chat, service progress and publication.
6. Staff sign in at /login; platform administrators use /admin and open event
   management when also approved. Customer sign-up at /signup automatically routes
   to /client. To recover from an incorrectly configured slug, fix the environment
   value in Vercel; don't enable unrestricted workspace creation as a workaround.

## Publishing

An operator can manually publish customer-facing text and/or an explicitly selected
file uploaded to the converted event. The customer sees only published items and
may download a file through an ownership-checked server function. Existing private
documents are not automatically shared. Withdrawal stops future access but cannot
recall downloaded copies. This is a manual publish workflow, not automatic financial
report generation or payment processing. No email or WhatsApp delivery is added.

## V6.4.1 — customer journey and operation queue

- Public navigation describes managed event services. The existing /pricing URL
  now offers an indicative budget allocation and event-specific quotation request,
  not a subscription or a posted service price.
- A first-time customer starts with the event brief; later visits show their own
  requests. Detail sections appear as the request reaches a relevant stage.
  Quote acceptance is not booking confirmation.
- Approved managers and administrators enter the request queue. Search and stage
  filtering are server-side and organization-scoped. An opened request is fetched
  separately so changing its stage does not close the detail view.
- The internal workspace is separate from platform administration and the
  customer account. Staff publish only appropriate updates, service progress and
  explicitly shared files. The customer's access remains limited to their own
  event records.
- Booking installments retain the existing feature flags. Practice checkout is
  clearly a simulation: simulated receipts are not proof of payment, and
  simulations cannot alter the actual balance or confirm a booking. Older QR
  links remain supported.
- No schema migration, organization rename, membership changes or new payment
  provider is required for this presentation and workflow correction.
