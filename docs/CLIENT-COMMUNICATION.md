# V6.2 · Client communication

Customers and agency operators can exchange plain-text messages per event request. The
client portal and Client requests area each have a notification inbox, unread badge,
per-user read receipts, conversation history, and upcoming deadlines. Lifecycle alerts
are written transactionally for new requests, review/decline, proposal/send/approval/revision,
conversion, service plan initialization and service progress. No private vendor data or
internal finance data is included. The inbox polls every 30 seconds while the page is
active; the conversation supports manual refresh. Reminders are calculated on opening
the inbox for the next seven days (event dates, proposal expiry, service targets).
There is no delivery outside the app, background scheduler or retroactive notification
backfill. Only authorized actors can read and send in their scoped request, and closed
requests (declined or cancelled events) cannot accept new messages.

## Deployment

1. Apply the additive Prisma migration after testing it in a database branch.
2. Deploy with existing `UTSAV_ENABLE_CLIENT_WORKFLOW=true`, then enable
   `UTSAV_ENABLE_CLIENT_COMMUNICATION=true` in Vercel and redeploy.
3. Retain `UTSAV_ENABLE_SERVICE_TRACKING=true` for service progress notifications.
4. Verify two distinct accounts, unread counts, messages, and service updates.
   Setting the communication flag to false hides the UI and stops recording new alerts
   without deleting historical records. Existing requests can start conversations.

Limits: 2,000 characters per message, 12 messages/account/minute, 20 items per
inbox or thread page, 25 read receipts per call. No attachments or external
email/WhatsApp delivery. Read receipts are per authenticated account, not global.
Use the opt-in integration tests only against an isolated localhost database.
