import { getPrisma } from "@/lib/db";
import type { Prisma, ClientActivityKind } from "@/generated/prisma/client";
import {
  clientCommunicationEnabled,
  otherSide,
  type CommunicationSide,
  type InboxInput,
  type ThreadInput,
  type MessageInput,
} from "./client-communication";

type Tx = Prisma.TransactionClient;
export type CommunicationActor =
  { side: "CUSTOMER"; userId: string } | { side: "AGENCY"; userId: string; organizationId: string };
export const communicationsEnabled = () =>
  clientCommunicationEnabled(
    process.env["UTSAV_ENABLE_CLIENT_WORKFLOW"] === "true",
    process.env["UTSAV_ENABLE_CLIENT_COMMUNICATION"],
  );
function requireCommunication() {
  if (!communicationsEnabled()) throw new Error("Client communication is not enabled.");
}
const SIZE = 20;
const activityOrder = [{ createdAt: "desc" }, { id: "desc" }] as const;
function requestScope(actor: CommunicationActor): Prisma.ClientRequestWhereInput {
  return {
    organization: { disabledAt: null },
    ...(actor.side === "CUSTOMER"
      ? { customerId: actor.userId }
      : { organizationId: actor.organizationId }),
  };
}
function incomingWhere(actor: CommunicationActor): Prisma.ClientActivityWhereInput {
  return {
    recipient: actor.side,
    ...(actor.side === "AGENCY" ? { organizationId: actor.organizationId } : {}),
    request: requestScope(actor),
  };
}
function selectActivity(actor: CommunicationActor) {
  // Actor identity and internal organization fields are intentionally not selected.
  return {
    id: true,
    requestId: true,
    recipient: true,
    kind: true,
    detail: true,
    createdAt: true,
    reads: { where: { userId: actor.userId }, select: { readAt: true } },
    request: { select: { title: true, organization: { select: { name: true } } } },
  } as const;
}
function scopeUnread(actor: CommunicationActor): Prisma.ClientActivityWhereInput {
  return { reads: { none: { userId: actor.userId } } };
}
async function checkThread(db: Tx, actor: CommunicationActor, requestId: string) {
  const request = await db.clientRequest.findFirst({
    where: { ...requestScope(actor), id: requestId },
    select: {
      id: true,
      organizationId: true,
      title: true,
      status: true,
      event: { select: { status: true } },
      organization: { select: { name: true } },
    },
  });
  if (!request) throw new Error("Request not found.");
  return request;
}
// Lifecycle alerts are inserted in the same database transaction as the action.
// When disabled, V6 and V6.1 never access either new table.
export async function recordClientActivity(
  tx: Tx,
  data: {
    requestId: string;
    organizationId: string;
    actorId: string;
    recipient: CommunicationSide;
    kind: ClientActivityKind;
    detail?: string;
  },
) {
  if (!communicationsEnabled()) return;
  await tx.clientActivity.create({ data });
}
async function withTransaction<T>(fn: (tx: Tx) => Promise<T>) {
  requireCommunication();
  for (let i = 0; i < 3; i++) {
    try {
      return await getPrisma().$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (!(e && typeof e === "object" && "code" in e && e.code === "P2034") || i === 2) throw e;
    }
  }
  throw new Error("Communication changed. Retry.");
}
export async function listClientInbox(actor: CommunicationActor, input: InboxInput) {
  requireCommunication();
  const db = getPrisma(),
    where = incomingWhere(actor);
  const [rows, unread] = await Promise.all([
    db.clientActivity.findMany({
      where: input.unreadOnly ? { ...where, ...scopeUnread(actor) } : where,
      select: selectActivity(actor),
      orderBy: [...activityOrder],
      skip: input.page * SIZE,
      take: SIZE + 1,
    }),
    db.clientActivity.count({ where: { ...where, ...scopeUnread(actor) } }),
  ]);
  return {
    items: rows.slice(0, SIZE).map(({ reads, ...r }) => ({ ...r, unread: !reads.length })),
    unread,
    hasNext: rows.length > SIZE,
  };
}
export async function listClientThread(actor: CommunicationActor, input: ThreadInput) {
  requireCommunication();
  const db = getPrisma();
  const req = await checkThread(db, actor, input.requestId);
  const rows = await db.clientActivity.findMany({
    where: { requestId: req.id, organizationId: req.organizationId },
    select: selectActivity(actor),
    orderBy: [...activityOrder],
    skip: input.page * SIZE,
    take: SIZE + 1,
  });
  return {
    title: req.title,
    agency: req.organization.name,
    hasNext: rows.length > SIZE,
    canSend: req.status !== "DECLINED" && req.event?.status !== "CANCELLED",
    items: rows
      .slice(0, SIZE)
      .map(({ reads, ...r }) => ({
        ...r,
        incoming: r.recipient === actor.side,
        unread: r.recipient === actor.side && !reads.length,
      }))
      .reverse(),
  };
}
export async function sendClientMessage(actor: CommunicationActor, input: MessageInput) {
  return withTransaction(async (tx) => {
    const req = await checkThread(tx, actor, input.requestId);
    if (req.status === "DECLINED" || req.event?.status === "CANCELLED")
      throw new Error("This request is closed for new messages.");
    // Per account across all requests and both roles; serializable prevents races.
    const count = await tx.clientActivity.count({
      where: {
        actorId: actor.userId,
        kind: "MESSAGE",
        createdAt: { gte: new Date(Date.now() - 60000) },
      },
    });
    if (count >= 12) throw new Error("Too many messages. Wait one minute and try again.");
    const row = await tx.clientActivity.create({
      data: {
        requestId: req.id,
        organizationId: req.organizationId,
        actorId: actor.userId,
        recipient: otherSide(actor.side),
        kind: "MESSAGE",
        detail: input.text,
      },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: {
        organizationId: req.organizationId,
        actorId: actor.userId,
        entityType: "ClientRequest",
        entityId: req.id,
        action: "client.message.sent",
        metadata: { activityId: row.id },
      },
    });
    return row;
  });
}
export async function markClientActivityRead(actor: CommunicationActor, ids: string[]) {
  return withTransaction(async (tx) => {
    const unique = [...new Set(ids)];
    const allowed = await tx.clientActivity.findMany({
      where: { ...incomingWhere(actor), id: { in: unique } },
      select: { id: true },
    });
    // Reject out-of-scope IDs, including one's own outgoing messages.
    if (allowed.length !== unique.length) throw new Error("Notification not found.");
    const result = await tx.clientActivityRead.createMany({
      data: allowed.map((a) => ({ activityId: a.id, userId: actor.userId })),
      skipDuplicates: true,
    });
    return { marked: result.count };
  });
}
export async function clientReminders(actor: CommunicationActor) {
  requireCommunication();
  const now = new Date(),
    until = new Date(now.valueOf() + 7 * 86400000),
    db = getPrisma(),
    scope = requestScope(actor);
  const [events, quotes] = await Promise.all([
    db.clientRequest.findMany({
      where: {
        ...scope,
        status: "CONVERTED",
        event: { status: { notIn: ["CANCELLED", "COMPLETED"] }, startAt: { gte: now, lte: until } },
      },
      select: { id: true, title: true, event: { select: { startAt: true } } },
      orderBy: { event: { startAt: "asc" } },
      take: 10,
    }),
    db.clientProposal.findMany({
      where: {
        status: "SENT",
        validUntil: { gte: now, lte: until },
        request: { ...scope, status: "PROPOSAL_SENT" },
      },
      select: { requestId: true, validUntil: true, request: { select: { title: true } } },
      orderBy: { validUntil: "asc" },
      take: 10,
    }),
  ]);
  // Date-only service targets are interpreted as calendar dates in India.
  const day = (date: Date) =>
    new Date(new Date(date.valueOf() + 330 * 60000).toISOString().slice(0, 10) + "T00:00:00Z");
  const services =
    process.env["UTSAV_ENABLE_SERVICE_TRACKING"] === "true"
      ? await db.clientService.findMany({
          where: {
            status: { notIn: ["COMPLETED", "NOT_IN_SCOPE"] },
            targetDate: { gte: day(now), lte: day(until) },
            request: {
              ...scope,
              status: "CONVERTED",
              event: { status: { notIn: ["CANCELLED", "COMPLETED"] } },
            },
          },
          select: {
            requestId: true,
            service: true,
            targetDate: true,
            request: { select: { title: true } },
          },
          orderBy: { targetDate: "asc" },
          take: 10,
        })
      : [];
  return [
    ...events.flatMap((r) =>
      r.event
        ? [
            {
              requestId: r.id,
              title: r.title,
              label: "Event starts",
              date: r.event.startAt,
              dateOnly: false,
            },
          ]
        : [],
    ),
    ...quotes.map((q) => ({
      requestId: q.requestId,
      title: q.request.title,
      label: "Proposal expires",
      date: q.validUntil,
      dateOnly: false,
    })),
    ...services.flatMap((s) =>
      s.targetDate
        ? [
            {
              requestId: s.requestId,
              title: s.request.title,
              label: s.service + " target",
              date: s.targetDate,
              dateOnly: true,
            },
          ]
        : [],
    ),
  ]
    .sort((a, b) => a.date.valueOf() - b.date.valueOf())
    .slice(0, 20);
}
export type ClientInbox = Awaited<ReturnType<typeof listClientInbox>>;
export type ClientThread = Awaited<ReturnType<typeof listClientThread>>;
