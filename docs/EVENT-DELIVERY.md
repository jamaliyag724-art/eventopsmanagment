# UTSAV V6.5 — event delivery and handover

Managed staff now operate the linked event from Client requests → Event delivery. Existing converted events use the existing event status; no history is fabricated and no records are migrated.

- **Confirm:** all requested services must have checklist entries; at least one service must be in scope; all in-scope services must be confirmed, in progress or completed. A linked engagement must still belong to this event and be confirmed/completed with an active vendor. An unlinked service is agency-managed.
- **Start:** same readiness checks; the scheduled start must have arrived. Staff attest to the real event status.
- **Complete:** all in-scope services must be completed; publication includes the event, schedule, approved quotation, delivery summary and customer-safe handover note. The customer can save the report as text from Shared updates.
- **Cancel:** only approved owners/admins; consent and a customer-facing explanation required. No automatic settlement or refund. A closed event cannot be reopened through ordinary CRUD. Service checklist becomes read-only; existing publications and records remain. Completed event conversations remain available for follow-up.
- Every transition records the actor, previous/new status and publication in the audit log and publishes an in-app alert when communication is enabled. These changes are atomic, and stale/concurrent transitions cannot duplicate the report.
- Quotation amount and verified collections are separate. Practice checkout never counts toward actual collections and does not control event delivery. No gateway, refund, tax invoice or real-world confirmation is implied.

Generic Events CRUD cannot override the linked event status or closed event details. Date-only edits cannot change agreed dates or truncate existing times. Separate non-client events retain existing controls. Historic events already marked complete/cancelled do not gain fabricated reports: staff can use Shared updates for genuine retrospective reports.

Uses existing tables and flags. No Neon migration or new environment variable is needed. Test with a disposable database, two customer accounts and approved staff. Start with an event whose scheduled start has arrived (for future events only confirm or cancel). Verify the completion check, separate receipt balance, notification, customer report and cross-account denial. Existing shared reports can be withdrawn in case of accidental disclosure; the lifecycle audit remains.
