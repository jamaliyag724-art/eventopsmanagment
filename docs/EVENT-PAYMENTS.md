# UTSAV V6.4 — Booking & event payment schedule

After an approved client proposal has been converted to an event, an approved agency operator can publish 1–6 dated installments. Their sum must exactly equal the approved quotation in integer paise. The schedule is locked after publication; changes/reconciliation need a deliberate future workflow. No historical event/customer records are backfilled.

The customer sees only their own schedule. The QR encodes a same-origin private customer-portal URL for the exact installment, not a UPI or bank payment URI. Scanning requires signing in as the original customer and explicitly confirming the simulation. It does not charge money, accept financial credentials, or update the verified balance, booking status, internal expenses or subscription billing. The downloadable HTML receipt is conspicuously marked DEMO / NO MONEY TRANSFERRED and has a Print / Save as PDF button.

Manual payment recording is separately opt-in. Only approved agency owners/admins can record the whole installment after independent verification. A unique transaction or cash receipt reference is required; the audit log captures the actor, amount, method and reference. The downloadable acknowledgment is not a tax invoice or independent bank confirmation. No real gateway, refunds, partial installments, reversal or automatic event confirmation are implemented. Keep manual recording disabled for an exclusively simulated portfolio deployment.

## Rollout

1. Apply additive migration `20270102190000_event_payments` to the target Neon database.
2. Deploy and set `UTSAV_ENABLE_EVENT_PAYMENT_DEMO=true` in the appropriate Vercel environments; redeploy. Both payment flags default off, so old production databases remain safe before the migration.
3. Leave `UTSAV_ENABLE_MANUAL_EVENT_PAYMENTS=false` until actual payments are independently verified.
4. From the approved agency workspace, select a converted customer event in Client requests, publish the schedule, sign into its original customer account on another device, scan the QR, confirm and verify the downloaded demo receipt. Verify actual balance remains unchanged.
5. Try a different customer account with the same QR URL; request must be denied, no amount or title displayed.
