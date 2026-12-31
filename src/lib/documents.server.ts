import { randomUUID } from "node:crypto";
import { getPrisma } from "./db";
import type { Prisma } from "@/generated/prisma/client";
import {
  requireTenantContext,
  requireOrganizationRole,
  requirePlatformAdmin,
  hasOrganizationRole,
  ADMIN_ROLES,
  OPERATOR_ROLES,
} from "./tenant-context";
import {
  DOCUMENT_EVENT_LIMIT,
  DOCUMENT_PAGE_SIZE,
  MAX_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_COUNT,
  PLATFORM_DOCUMENT_BYTES,
  PLATFORM_DOCUMENT_COUNT,
  type DocumentListInput,
  type DocumentUploadInput,
  type DocumentActionInput,
} from "./documents.config";
import { decodeValidatedDocument, normalizeDocumentName } from "./document-validation.server";

async function documentTenant(workspaceId: string) {
  const tenant = await requireTenantContext();
  // The client workspace ID is only an expectation; never an authorization source.
  if (workspaceId !== tenant.organizationId)
    throw new Error("Workspace changed. Reload and try again.");
  return tenant;
}

const metadataSelect = {
  id: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  category: true,
  createdAt: true,
  eventId: true,
  event: { select: { name: true } },
  uploadedBy: { select: { name: true } },
} as const;

export async function readWorkspaceDocuments(input: DocumentListInput) {
  const t = await documentTenant(input.workspaceId);
  const db = getPrisma();
  const where: Prisma.DocumentWhereInput = {
    organizationId: t.organizationId,
    ...(input.event === "all"
      ? {}
      : { eventId: input.event === "unassigned" ? null : input.event }),
    ...(input.category === "all" ? {} : { category: input.category }),
    ...(input.mime === "all" ? {} : { mimeType: input.mime }),
    ...(input.search
      ? {
          OR: [
            { fileName: { contains: input.search, mode: "insensitive" } },
            { category: { contains: input.search, mode: "insensitive" } },
            { event: { name: { contains: input.search, mode: "insensitive" } } },
            { uploadedBy: { name: { contains: input.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, usage, events] = await Promise.all([
    db.document.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: input.page * DOCUMENT_PAGE_SIZE,
      take: DOCUMENT_PAGE_SIZE,
      select: metadataSelect,
    }),
    db.document.count({ where }),
    db.document.aggregate({
      where: { organizationId: t.organizationId },
      _sum: { sizeBytes: true },
      _count: { _all: true },
    }),
    db.event.findMany({
      where: { organizationId: t.organizationId },
      orderBy: [{ startAt: "desc" }, { id: "desc" }],
      take: DOCUMENT_EVENT_LIMIT,
      select: { id: true, name: true },
    }),
  ]);
  // Check availability without returning binary payloads in the metadata list.
  const missing = rows.length
    ? await db.document.findMany({
        where: {
          organizationId: t.organizationId,
          id: { in: rows.map((row) => row.id) },
          payload: null,
        },
        select: { id: true },
      })
    : [];
  const missingIds = new Set(missing.map((row) => row.id));
  return {
    rows: rows.map((row) => ({
      id: row.id,
      fileName: row.fileName,
      mimeType: row.mimeType,
      sizeBytes: Number(row.sizeBytes),
      category: row.category,
      createdAt: row.createdAt.toISOString(),
      eventId: row.eventId,
      eventName: row.event?.name ?? null,
      uploadedBy: row.uploadedBy.name,
      available: !missingIds.has(row.id),
    })),
    total,
    pageSize: DOCUMENT_PAGE_SIZE,
    used: Number(usage._sum.sizeBytes ?? 0),
    count: usage._count._all,
    limit: WORKSPACE_DOCUMENT_BYTES,
    countLimit: WORKSPACE_DOCUMENT_COUNT,
    maxFileBytes: MAX_DOCUMENT_BYTES,
    events,
    canWrite: hasOrganizationRole(t.role, OPERATOR_ROLES),
    canDelete: hasOrganizationRole(t.role, ADMIN_ROLES),
  };
}

export async function storeWorkspaceDocument(input: DocumentUploadInput) {
  const t = await documentTenant(input.workspaceId);
  requireOrganizationRole(t, OPERATOR_ROLES);
  const bytes = decodeValidatedDocument(input.base64, input.mimeType);
  const fileName = normalizeDocumentName(input.fileName, input.mimeType);
  const db = getPrisma();
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(
        async (tx) => {
          if (input.eventId) {
            const event = await tx.event.findFirst({
              where: { id: input.eventId, organizationId: t.organizationId },
              select: { id: true },
            });
            if (!event) throw new Error("Selected event is not available in this workspace.");
          }
          const workspaceUsage = await tx.document.aggregate({
            where: { organizationId: t.organizationId },
            _sum: { sizeBytes: true },
            _count: { _all: true },
          });
          if (
            Number(workspaceUsage._sum.sizeBytes ?? 0) + bytes.length > WORKSPACE_DOCUMENT_BYTES ||
            workspaceUsage._count._all >= WORKSPACE_DOCUMENT_COUNT
          ) {
            throw new Error(
              "Workspace document storage limit reached. Remove unused documents first.",
            );
          }
          const platformUsage = await tx.document.aggregate({
            _sum: { sizeBytes: true },
            _count: { _all: true },
          });
          if (
            Number(platformUsage._sum.sizeBytes ?? 0) + bytes.length > PLATFORM_DOCUMENT_BYTES ||
            platformUsage._count._all >= PLATFORM_DOCUMENT_COUNT
          ) {
            throw new Error("Demo-wide storage limit reached. Contact your administrator.");
          }
          const row = await tx.document.create({
            data: {
              organizationId: t.organizationId,
              uploadedById: t.userId,
              eventId: input.eventId,
              fileName,
              mimeType: input.mimeType,
              sizeBytes: BigInt(bytes.length),
              storageKey: randomUUID(),
              payload: new Uint8Array(bytes),
              category: input.category,
            },
            select: { id: true },
          });
          await tx.auditLog.create({
            data: {
              organizationId: t.organizationId,
              actorId: t.userId,
              action: "document.uploaded",
              entityType: "Document",
              entityId: row.id,
              metadata: { fileName, category: input.category, sizeBytes: bytes.length },
            },
          });
          return { id: row.id };
        },
        { isolationLevel: "Serializable" },
      );
    } catch (error) {
      // PostgreSQL serialization conflicts must re-read both quota totals.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2034" &&
        attempt < 2
      )
        continue;
      throw error;
    }
  }
  throw new Error("Storage is busy. Try again.");
}

export async function readWorkspaceDocument(input: DocumentActionInput) {
  const t = await documentTenant(input.workspaceId);
  const db = getPrisma();
  return db.$transaction(async (tx) => {
    const row = await tx.document.findFirst({
      where: { id: input.id, organizationId: t.organizationId },
      select: { fileName: true, mimeType: true, payload: true },
    });
    if (
      !row?.payload ||
      row.payload.byteLength === 0 ||
      row.payload.byteLength > MAX_DOCUMENT_BYTES
    )
      throw new Error("File unavailable.");
    await tx.auditLog.create({
      data: {
        organizationId: t.organizationId,
        actorId: t.userId,
        action: "document.downloaded",
        entityType: "Document",
        entityId: input.id,
      },
    });
    // Keep downloads as attachments; never return HTML or render untrusted files inline.
    return { fileName: row.fileName, base64: Buffer.from(row.payload).toString("base64") };
  });
}

export async function deleteWorkspaceDocument(input: DocumentActionInput) {
  const t = await documentTenant(input.workspaceId);
  requireOrganizationRole(t, ADMIN_ROLES);
  return getPrisma().$transaction(async (tx) => {
    const result = await tx.document.deleteMany({
      where: { id: input.id, organizationId: t.organizationId },
    });
    if (!result.count) throw new Error("File unavailable.");
    await tx.auditLog.create({
      data: {
        organizationId: t.organizationId,
        actorId: t.userId,
        action: "document.removed",
        entityType: "Document",
        entityId: input.id,
      },
    });
    return { success: true };
  });
}

export async function readPlatformDocumentUsage() {
  await requirePlatformAdmin();
  const db = getPrisma();
  const [usage, unavailable, groups] = await Promise.all([
    db.document.aggregate({ _sum: { sizeBytes: true }, _count: { _all: true } }),
    db.document.count({ where: { payload: null } }),
    db.document.groupBy({
      by: ["organizationId"],
      _sum: { sizeBytes: true },
      _count: { _all: true },
      orderBy: [{ _sum: { sizeBytes: "desc" } }, { organizationId: "asc" }],
      take: 20,
    }),
  ]);
  const organizations = groups.length
    ? await db.organization.findMany({
        where: { id: { in: groups.map((g) => g.organizationId) } },
        select: { id: true, name: true },
      })
    : [];
  const names = new Map(organizations.map((o) => [o.id, o.name]));
  return {
    used: Number(usage._sum.sizeBytes ?? 0),
    count: usage._count._all,
    unavailable,
    limit: PLATFORM_DOCUMENT_BYTES,
    countLimit: PLATFORM_DOCUMENT_COUNT,
    workspaceLimit: WORKSPACE_DOCUMENT_BYTES,
    workspaces: groups.map((g) => ({
      id: g.organizationId,
      name: names.get(g.organizationId) ?? "Workspace",
      used: Number(g._sum.sizeBytes ?? 0),
      count: g._count._all,
    })),
  };
}
