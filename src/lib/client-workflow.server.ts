import type { RequestStage } from "./client-journey";
import { targetAgencySlug, managedModeEnabled, managedAgencySlug } from "./managed-access";
import { recordClientActivity } from "./client-communication.server";
import { clientServicesEnabled, seedClientServices } from "./client-services.server";
import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import {
  canDecline,
  canQuote,
  PAGE_SIZE,
  sumQuote,
  type RequestInput,
  type QuoteInput,
  type DecisionInput,
  type ReviewInput,
} from "./client-workflow";

export const clientWorkflowEnabled = () => process.env["UTSAV_ENABLE_CLIENT_WORKFLOW"] === "true";
export function requireClientWorkflow() {
  if (!clientWorkflowEnabled())
    throw new Error("Client requests are not enabled for this deployment.");
}
type Tx = Prisma.TransactionClient;
type Agency = { organizationId: string; userId: string };
const quoteSelect = {
  id: true,
  version: true,
  lines: true,
  totalPaise: true,
  notes: true,
  validUntil: true,
  status: true,
  responseNote: true,
  respondedAt: true,
  createdAt: true,
} as const;
const requestSelect = {
  id: true,
  title: true,
  eventType: true,
  startAt: true,
  endAt: true,
  city: true,
  venueName: true,
  guestCount: true,
  budgetPaise: true,
  services: true,
  notes: true,
  phone: true,
  status: true,
  decisionNote: true,
  createdAt: true,
  updatedAt: true,
  organization: { select: { name: true } },
  event: {
    select: {
      id: true,
      name: true,
      status: true,
      startAt: true,
      endAt: true,
      city: true,
      venueName: true,
    },
  },
  proposals: { select: quoteSelect, orderBy: { version: "desc" as const } },
} as const;
async function transaction<T>(fn: (tx: Tx) => Promise<T>) {
  requireClientWorkflow();
  // Concurrent approve, revise, send, or conversion operations cannot both win.
  for (let i = 0; i < 6; i++) {
    try {
      return await getPrisma().$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (!(e && typeof e === "object" && "code" in e && e.code === "P2034") || i === 5) throw e;
      // A competing transaction may still be committing. Avoid retrying in a
      // tight loop against the same serialization conflict; all work is atomic.
      await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** i + Math.random() * 25));
    }
  }
  throw new Error("Request changed. Refresh and try again.");
}
async function audit(
  tx: Tx,
  actor: Agency,
  requestId: string,
  action: string,
  metadata: Prisma.InputJsonObject = {},
) {
  await tx.auditLog.create({
    data: {
      actorId: actor.userId,
      organizationId: actor.organizationId,
      entityType: "ClientRequest",
      entityId: requestId,
      action,
      metadata,
    },
  });
}
async function scoped(tx: Tx, agency: Agency, requestId: string) {
  const row = await tx.clientRequest.findFirst({
    where: { id: requestId, organizationId: agency.organizationId },
    include: { proposals: { orderBy: { version: "desc" }, take: 1 } },
  });
  if (!row) throw new Error("Request not found.");
  return row;
}
export async function agencyList(
  agency: Agency,
  page: number,
  search = "",
  stage: RequestStage = "ALL",
  requestId?: string,
) {
  requireClientWorkflow();
  const db = getPrisma();
  const where: Prisma.ClientRequestWhereInput = {
    organizationId: agency.organizationId,
    ...(requestId ? { id: requestId } : {}),
    ...(stage !== "ALL" ? { status: stage } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" } },
            { city: { contains: search, mode: "insensitive" } },
            { eventType: { contains: search, mode: "insensitive" } },
            { customer: { name: { contains: search, mode: "insensitive" } } },
            { customer: { email: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [org, items, count] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: agency.organizationId },
      select: { name: true, slug: true, clientIntake: { select: { enabled: true } } },
    }),
    db.clientRequest.findMany({
      where,
      select: {
        ...requestSelect,
        customer: { select: { name: true, email: true, emailVerified: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
    db.clientRequest.count({ where }),
  ]);
  return {
    count,
    name: org.name,
    slug: org.slug,
    intakeEnabled: org.clientIntake?.enabled ?? false,
    items: items.slice(0, PAGE_SIZE),
    hasNext: items.length > PAGE_SIZE,
  };
}
export async function setIntake(agency: Agency, enabled: boolean) {
  return transaction(async (tx) => {
    await tx.clientIntake.upsert({
      where: { organizationId: agency.organizationId },
      create: { organizationId: agency.organizationId, enabled },
      update: { enabled },
    });
    await audit(tx, agency, agency.organizationId, "client.intake.changed", { enabled });
    return { enabled };
  });
}
export async function customerList(userId: string, page: number, agency: string) {
  requireClientWorkflow();
  const db = getPrisma();
  const slug = targetAgencySlug(agency);
  const [target, items] = await Promise.all([
    slug
      ? db.organization.findFirst({
          where: { slug, disabledAt: null, clientIntake: { enabled: true } },
          select: { name: true, slug: true },
        })
      : null,
    db.clientRequest.findMany({
      where: { customerId: userId, organization: { disabledAt: null } },
      select: requestSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE + 1,
    }),
  ]);
  return { agency: target, items: items.slice(0, PAGE_SIZE), hasNext: items.length > PAGE_SIZE };
}
export async function submitRequest(userId: string, input: RequestInput) {
  return transaction(async (tx) => {
    const now = new Date();
    if (new Date(input.startAt) <= now) throw new Error("Event start must be in the future.");
    const slug = targetAgencySlug(input.agency);
    if (managedModeEnabled() && (!slug || (input.agency && input.agency !== managedAgencySlug())))
      throw new Error("Submit requests through UTSAV.");
    const org = await tx.organization.findFirst({
      where: { slug, disabledAt: null, clientIntake: { enabled: true } },
      select: { id: true },
    });
    if (!org) throw new Error("This agency is not accepting requests.");
    // Bound repetitive submissions without trusting a client-side rate limit.
    const recent = await tx.clientRequest.count({
      where: { customerId: userId, createdAt: { gte: new Date(now.valueOf() - 86400000) } },
    });
    if (recent >= 10) throw new Error("Daily request limit reached.");
    const { agency: _, startAt, endAt, ...fields } = input;
    const row = await tx.clientRequest.create({
      data: {
        ...fields,
        organizationId: org.id,
        customerId: userId,
        startAt: new Date(startAt),
        endAt: new Date(endAt),
      },
      select: { id: true },
    });
    await audit(tx, { organizationId: org.id, userId }, row.id, "client.request.submitted");
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: org.id,
      actorId: userId,
      recipient: "AGENCY",
      kind: "REQUEST_SUBMITTED",
    });
    return row;
  });
}
export async function reviewRequest(agency: Agency, input: ReviewInput) {
  return transaction(async (tx) => {
    const row = await scoped(tx, agency, input.requestId);
    const review = input.action === "review";
    if (review ? row.status !== "SUBMITTED" : !canDecline(row.status))
      throw new Error("This request cannot be updated in its current state.");
    if (!review && row.proposals[0]?.status === "SENT")
      await tx.clientProposal.update({
        where: { id: row.proposals[0].id },
        data: { status: "SUPERSEDED" },
      });
    const status = review ? "IN_REVIEW" : "DECLINED";
    await tx.clientRequest.update({
      where: { id: row.id },
      data: { status, decisionNote: review ? null : input.note },
    });
    await audit(tx, agency, row.id, "client.request." + status.toLowerCase());
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: agency.organizationId,
      actorId: agency.userId,
      recipient: "CUSTOMER",
      kind: review ? "REQUEST_REVIEWED" : "REQUEST_DECLINED",
    });
    return { status };
  });
}
export async function sendQuote(agency: Agency, input: QuoteInput) {
  return transaction(async (tx) => {
    const row = await scoped(tx, agency, input.requestId);
    if (!canQuote(row.status)) throw new Error("Review this request before sending a proposal.");
    const latest = row.proposals[0];
    if ((latest?.version ?? 0) >= 20) throw new Error("Proposal revision limit reached.");
    const expiry = new Date(input.validUntil);
    const now = Date.now();
    if (expiry.valueOf() <= now || expiry > row.startAt || expiry.valueOf() > now + 90 * 86400000)
      throw new Error("Choose a proposal expiry within 90 days and before the event starts.");
    if (latest?.status === "SENT")
      await tx.clientProposal.update({ where: { id: latest.id }, data: { status: "SUPERSEDED" } });
    const quote = await tx.clientProposal.create({
      data: {
        requestId: row.id,
        organizationId: agency.organizationId,
        version: (latest?.version ?? 0) + 1,
        lines: input.lines,
        totalPaise: sumQuote(input.lines),
        notes: input.notes,
        validUntil: expiry,
      },
      select: { id: true, version: true },
    });
    await tx.clientRequest.update({
      where: { id: row.id },
      data: { status: "PROPOSAL_SENT", decisionNote: null },
    });
    await audit(tx, agency, row.id, "client.proposal.sent", {
      proposalId: quote.id,
      version: quote.version,
      totalPaise: sumQuote(input.lines),
    });
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: agency.organizationId,
      actorId: agency.userId,
      recipient: "CUSTOMER",
      kind: "PROPOSAL_SENT",
      detail: "Proposal v" + quote.version,
    });
    return quote;
  });
}
export async function respondToQuote(userId: string, input: DecisionInput) {
  return transaction(async (tx) => {
    const row = await tx.clientRequest.findFirst({
      where: { id: input.requestId, customerId: userId, organization: { disabledAt: null } },
      include: { proposals: { orderBy: { version: "desc" }, take: 1 } },
    });
    const quote = row?.proposals[0];
    if (
      !row ||
      !quote ||
      row.status !== "PROPOSAL_SENT" ||
      quote.status !== "SENT" ||
      quote.id !== input.proposalId
    )
      throw new Error("This proposal is no longer available for a decision.");
    if (quote.validUntil <= new Date())
      throw new Error("This proposal has expired. Ask the agency for a new proposal.");
    const approve = input.decision === "approve";
    if (approve && quote.totalPaise > row.budgetPaise && !input.acceptOverBudget)
      throw new Error("Confirm the above-budget total before approving.");
    const status = approve ? "APPROVED" : "REVISION_REQUESTED";
    await tx.clientProposal.update({
      where: { id: quote.id },
      data: { status, responseNote: input.note || null, respondedAt: new Date() },
    });
    await tx.clientRequest.update({ where: { id: row.id }, data: { status } });
    await audit(
      tx,
      { organizationId: row.organizationId, userId },
      row.id,
      "client.proposal." + status.toLowerCase(),
      { proposalId: quote.id, version: quote.version },
    );
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: row.organizationId,
      actorId: userId,
      recipient: "AGENCY",
      kind: approve ? "PROPOSAL_APPROVED" : "REVISION_REQUESTED",
      detail: "Proposal v" + quote.version,
    });
    return { status };
  });
}
export async function convertRequest(agency: Agency, requestId: string) {
  return transaction(async (tx) => {
    const row = await scoped(tx, agency, requestId);
    if (row.status === "CONVERTED" && row.eventId) return { eventId: row.eventId };
    const quote = row.proposals[0];
    if (row.status !== "APPROVED" || quote?.status !== "APPROVED")
      throw new Error("Customer approval is required before creating the event.");
    const event = await tx.event.create({
      data: {
        organizationId: agency.organizationId,
        createdById: agency.userId,
        name: row.title,
        eventType: row.eventType,
        status: "PLANNING",
        description: `Customer-approved proposal v${quote.version}. Requested services: ${row.services.join(", ")}. Guests: ${row.guestCount}.\n${row.notes || ""}`,
        startAt: row.startAt,
        endAt: row.endAt,
        city: row.city,
        venueName: row.venueName || null,
        budget: (quote.totalPaise / 100).toFixed(2),
        currency: "INR",
        timezone: "Asia/Kolkata",
      },
      select: { id: true },
    });
    await tx.clientRequest.update({
      where: { id: row.id },
      data: { status: "CONVERTED", eventId: event.id },
    });
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: agency.organizationId,
      actorId: agency.userId,
      recipient: "CUSTOMER",
      kind: "EVENT_CREATED",
    });
    if (clientServicesEnabled()) await seedClientServices(tx, agency, row.id, row.services);
    await audit(tx, agency, row.id, "client.request.converted", {
      eventId: event.id,
      proposalId: quote.id,
    });
    await tx.auditLog.create({
      data: {
        organizationId: agency.organizationId,
        actorId: agency.userId,
        action: "event.created",
        entityType: "Event",
        entityId: event.id,
        metadata: { clientRequestId: row.id },
      },
    });
    return { eventId: event.id };
  });
}
export type AgencyList = Awaited<ReturnType<typeof agencyList>>;
export type CustomerList = Awaited<ReturnType<typeof customerList>>;
