import type { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "./db";
import { managedModeEnabled, managedAgencySlug } from "./managed-access";
import { clientServicesEnabled } from "./client-services.server";
import { recordClientActivity } from "./client-communication.server";
import { paymentOptions } from "./client-payments.server";
import { formatDate, formatMoney, workflowLabel } from "./client-workflow";
import {
  isClosedEvent,
  lifecycleTarget,
  lifecycleTitle,
  nextLifecycleAction,
  readiness,
  lifecycleActionSchema,
  type LifecycleInput,
} from "./client-lifecycle";

type Tx = Prisma.TransactionClient;
type Agency = { organizationId: string; userId: string; role: string };
export const lifecycleEnabled = () =>
  managedModeEnabled() &&
  !!managedAgencySlug() &&
  process.env["UTSAV_ENABLE_CLIENT_WORKFLOW"] === "true";
const isAdmin = (a: Agency) =>
  a.role
    .split(",")
    .map((r) => r.trim())
    .some((r) => ["owner", "admin"].includes(r));
function requireOperator(a: Agency) {
  if (
    !a.role
      .split(",")
      .map((r) => r.trim())
      .some((r) => ["owner", "admin", "manager"].includes(r))
  )
    throw new Error("Event management permission required.");
}
async function scope(tx: Tx, agency: Agency, requestId: string) {
  if (!lifecycleEnabled()) throw new Error("Event delivery management is not enabled.");
  requireOperator(agency);
  const req = await tx.clientRequest.findFirst({
    where: {
      id: requestId,
      organizationId: agency.organizationId,
      status: "CONVERTED",
      organization: { slug: managedAgencySlug(), disabledAt: null },
    },
    select: {
      id: true,
      organizationId: true,
      title: true,
      services: true,
      event: {
        select: { id: true, status: true, startAt: true, endAt: true, city: true, venueName: true },
      },
      proposals: {
        where: { status: "APPROVED" },
        select: { totalPaise: true, version: true },
        take: 2,
      },
    },
  });
  if (!req?.event || req.proposals.length !== 1)
    throw new Error("Approved event request not found.");
  return { ...req, event: req.event, quote: req.proposals[0]! };
}
type Scope = Awaited<ReturnType<typeof scope>>;
async function snapshot(tx: Tx, req: Scope, agency: Agency) {
  const enabled = clientServicesEnabled();
  const plan = enabled
    ? await tx.clientService.findMany({
        where: { requestId: req.id, organizationId: req.organizationId },
        select: {
          service: true,
          status: true,
          eventVendorId: true,
          engagement: {
            select: {
              status: true,
              eventId: true,
              organizationId: true,
              vendor: { select: { status: true } },
            },
          },
        },
        orderBy: { service: "asc" },
      })
    : [];
  const services = plan.map((s) => ({
    service: s.service,
    status: s.status,
    linkedVendorValid:
      !s.eventVendorId ||
      !!(
        s.engagement &&
        s.engagement.organizationId === req.organizationId &&
        s.engagement.eventId === req.event.id &&
        ["CONFIRMED", "COMPLETED"].includes(s.engagement.status) &&
        s.engagement.vendor.status !== "INACTIVE"
      ),
  }));
  const next = nextLifecycleAction(req.event.status);
  const blockers = next
    ? enabled
      ? readiness(req.services, services, next)
      : ["Enable service tracking before advancing this event."]
    : [];
  if ((next === "start" || next === "complete") && req.event.startAt.getTime() > Date.now())
    blockers.push("The scheduled event start has not arrived.");
  const flags = paymentOptions();
  const installments =
    flags.demo || flags.manual
      ? await tx.clientPaymentInstallment.findMany({
          where: { requestId: req.id, organizationId: req.organizationId },
          select: { amountPaise: true, verifiedPaidAt: true },
        })
      : [];
  const verified = installments.reduce((sum, i) => sum + (i.verifiedPaidAt ? i.amountPaise : 0), 0);
  return {
    status: req.event.status,
    next,
    blockers,
    canCancel: isAdmin(agency) && !isClosedEvent(req.event.status),
    services,
    quotePaise: req.quote.totalPaise,
    verifiedPaise: verified,
    schedulePublished: installments.length > 0,
    paymentTracking: flags.demo || flags.manual,
    serviceTracking: enabled,
  };
}
export async function readLifecycle(agency: Agency, requestId: string) {
  return getPrisma().$transaction(
    async (tx) => snapshot(tx, await scope(tx, agency, requestId), agency),
    { isolationLevel: "RepeatableRead" },
  );
}
export async function advanceLifecycle(agency: Agency, raw: LifecycleInput) {
  const input = lifecycleActionSchema.parse(raw);
  return getPrisma().$transaction(
    async (tx) => {
      const req = await scope(tx, agency, input.requestId);
      if (req.event.status !== input.expectedStatus)
        throw new Error("Event status changed. Refresh before continuing.");
      if (isClosedEvent(req.event.status)) throw new Error("This event is closed.");
      const state = await snapshot(tx, req, agency);
      if (input.action === "cancel") {
        if (!state.canCancel)
          throw new Error("Only an owner or administrator can cancel an event.");
      } else {
        if (input.action !== state.next)
          throw new Error("Follow the event delivery stages in order.");
        if (state.blockers.length) throw new Error(state.blockers[0]);
      }
      if (
        (await tx.clientPublication.count({
          where: { requestId: req.id, organizationId: req.organizationId },
        })) >= 100
      )
        throw new Error(
          "Shared update limit reached. Review old shared updates before continuing.",
        );
      const status = lifecycleTarget[input.action];
      const title = lifecycleTitle[input.action];
      const result = await tx.event.updateMany({
        where: {
          id: req.event.id,
          organizationId: req.organizationId,
          status: input.expectedStatus,
        },
        data: { status },
      });
      if (result.count !== 1) throw new Error("Event status changed. Refresh before continuing.");
      let body = input.update;
      if (input.action === "complete") {
        body = [
          input.update,
          "Event: " + req.title,
          "Scheduled start: " + formatDate(req.event.startAt) + " IST",
          ...(req.event.endAt ? ["Scheduled end: " + formatDate(req.event.endAt) + " IST"] : []),
          "Location: " + [req.event.venueName, req.event.city].filter(Boolean).join(", "),
          "Approved quotation v" + req.quote.version + ": " + formatMoney(req.quote.totalPaise),
          "Delivery summary:",
          ...state.services.map((s) => "• " + s.service + " — " + workflowLabel(s.status)),
          "This handover records agency-reported delivery. It is not a receipt or tax invoice; any outstanding installments are handled separately.",
        ].join("\n");
      }
      if (input.action === "cancel")
        body +=
          "\n\nCancellation does not automatically issue a refund or change recorded receipts. Contact UTSAV about settlement.";
      const publication = await tx.clientPublication.create({
        data: { requestId: req.id, organizationId: req.organizationId, title, body },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          organizationId: req.organizationId,
          actorId: agency.userId,
          entityType: "Event",
          entityId: req.event.id,
          action: "client.event.lifecycle.changed",
          metadata: {
            requestId: req.id,
            from: input.expectedStatus,
            to: status,
            publicationId: publication.id,
          },
        },
      });
      await recordClientActivity(tx, {
        requestId: req.id,
        organizationId: req.organizationId,
        actorId: agency.userId,
        recipient: "CUSTOMER",
        kind: "REPORT_PUBLISHED",
        detail: title,
      });
      return { status, publicationId: publication.id };
    },
    { isolationLevel: "Serializable" },
  );
}
// Prevent the generic Events CRUD route from bypassing this workflow.
export async function guardLinkedEventEdit(
  tx: Tx,
  organizationId: string,
  eventId: string,
  status?: string,
) {
  if (!lifecycleEnabled()) return null;
  const event = await tx.event.findFirst({
    where: { id: eventId, organizationId, clientRequest: { isNot: null } },
    select: { status: true, startAt: true, endAt: true },
  });
  if (!event) return null;
  if (status === undefined || status !== event.status)
    throw new Error("Manage this customer event's status in Client requests → Event delivery.");
  if (isClosedEvent(event.status))
    throw new Error("Completed or cancelled customer events are read-only.");
  return event;
}
