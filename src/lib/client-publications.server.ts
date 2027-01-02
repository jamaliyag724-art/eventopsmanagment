import { getPrisma } from "./db";
import { managedModeEnabled } from "./managed-access";
import { MAX_DOCUMENT_BYTES } from "./documents.config";
import { recordClientActivity } from "./client-communication.server";
import type { Prisma } from "@/generated/prisma/client";
import type { PublicationInput } from "./client-publications";

type Actor =
  { side: "AGENCY"; userId: string; organizationId: string } | { side: "CUSTOMER"; userId: string };
type Tx = Prisma.TransactionClient;
const enabled = () =>
  managedModeEnabled() && process.env["UTSAV_ENABLE_CLIENT_WORKFLOW"] === "true";
async function request(tx: Tx, actor: Actor, id: string) {
  if (!enabled()) throw new Error("Customer publications are not enabled.");
  const req = await tx.clientRequest.findFirst({
    where: {
      id,
      organization: { disabledAt: null },
      status: "CONVERTED",
      ...(actor.side === "AGENCY"
        ? { organizationId: actor.organizationId }
        : { customerId: actor.userId }),
    },
    select: { id: true, organizationId: true, eventId: true },
  });
  if (!req?.eventId) throw new Error("Event request not found.");
  return { ...req, eventId: req.eventId };
}
function documentScope(req: { organizationId: string; eventId: string }) {
  return {
    organizationId: req.organizationId,
    eventId: req.eventId,
    payload: { not: null },
    sizeBytes: { lte: BigInt(MAX_DOCUMENT_BYTES) },
  } satisfies Prisma.DocumentWhereInput;
}
function publicationWhere(req: { id: string; organizationId: string; eventId: string }) {
  return {
    requestId: req.id,
    organizationId: req.organizationId,
    OR: [{ documentId: null }, { document: documentScope(req) }],
  } satisfies Prisma.ClientPublicationWhereInput;
}
export async function readPublications(actor: Actor, requestId: string) {
  const db = getPrisma(),
    req = await request(db, actor, requestId);
  const items = await db.clientPublication.findMany({
    where: publicationWhere(req),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 100,
    select: {
      id: true,
      title: true,
      body: true,
      createdAt: true,
      document: { select: { fileName: true } },
    },
  });
  const documents =
    actor.side === "AGENCY"
      ? await db.document.findMany({
          where: documentScope(req),
          take: 200,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          select: { id: true, fileName: true },
        })
      : [];
  return { items, documents };
}
export async function publishReport(
  actor: Extract<Actor, { side: "AGENCY" }>,
  input: PublicationInput,
) {
  return getPrisma().$transaction(
    async (tx) => {
      const req = await request(tx, actor, input.requestId);
      if ((await tx.clientPublication.count({ where: { requestId: req.id } })) >= 100)
        throw new Error("Publication limit reached. Withdraw an old publication first.");
      if (
        input.documentId &&
        !(await tx.document.findFirst({
          where: { ...documentScope(req), id: input.documentId },
          select: { id: true },
        }))
      )
        throw new Error("Select an available document belonging to this event.");
      const row = await tx.clientPublication.create({
        data: {
          requestId: req.id,
          organizationId: req.organizationId,
          title: input.title,
          body: input.body || null,
          documentId: input.documentId || null,
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          organizationId: req.organizationId,
          actorId: actor.userId,
          entityType: "ClientPublication",
          entityId: row.id,
          action: "client.publication.published",
        },
      });
      await recordClientActivity(tx, {
        requestId: req.id,
        organizationId: req.organizationId,
        actorId: actor.userId,
        recipient: "CUSTOMER",
        kind: "REPORT_PUBLISHED",
      });
      return row;
    },
    { isolationLevel: "Serializable" },
  );
}
export async function withdrawPublication(
  actor: Extract<Actor, { side: "AGENCY" }>,
  requestId: string,
  publicationId: string,
) {
  return getPrisma().$transaction(async (tx) => {
    const req = await request(tx, actor, requestId);
    if (
      !(
        await tx.clientPublication.deleteMany({
          where: { id: publicationId, requestId: req.id, organizationId: req.organizationId },
        })
      ).count
    )
      throw new Error("Publication not found.");
    await tx.auditLog.create({
      data: {
        organizationId: req.organizationId,
        actorId: actor.userId,
        entityType: "ClientPublication",
        entityId: publicationId,
        action: "client.publication.withdrawn",
      },
    });
    return { success: true };
  });
}
export async function downloadPublication(
  actor: Extract<Actor, { side: "CUSTOMER" }>,
  requestId: string,
  publicationId: string,
) {
  return getPrisma().$transaction(async (tx) => {
    const req = await request(tx, actor, requestId);
    const row = await tx.clientPublication.findFirst({
      where: { ...publicationWhere(req), id: publicationId, document: documentScope(req) },
      select: { document: { select: { fileName: true, payload: true, sizeBytes: true } } },
    });
    if (!row?.document?.payload || row.document.payload.length > MAX_DOCUMENT_BYTES)
      throw new Error("Shared file unavailable.");
    await tx.auditLog.create({
      data: {
        organizationId: req.organizationId,
        actorId: actor.userId,
        entityType: "ClientPublication",
        entityId: publicationId,
        action: "client.publication.downloaded",
      },
    });
    return {
      fileName: row.document.fileName,
      base64: Buffer.from(row.document.payload).toString("base64"),
    };
  });
}
