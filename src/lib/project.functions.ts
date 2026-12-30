import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { getPrisma } from "./db";
import {
  requireTenantContext,
  requireOrganizationRole,
  requirePlatformAdmin,
  hasOrganizationRole,
  ADMIN_ROLES,
  OPERATOR_ROLES,
} from "./tenant-context";

const id = z.string().min(1).max(160);
const money = { FREE: 0, TEAM: 999, STUDIO: 2499 } as const;
export const submitContactEnquiry = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({
        name: z.string().trim().min(2).max(120),
        email: z
          .string()
          .trim()
          .email()
          .max(160)
          .transform((x) => x.toLowerCase()),
        company: z.string().trim().max(160),
        phone: z.string().trim().max(40),
        message: z.string().trim().min(5).max(2000),
      })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    const db = getPrisma();
    await db.$transaction(
      async (tx) => {
        const count = await tx.contactEnquiry.count({
          where: { email: data.email, createdAt: { gte: new Date(Date.now() - 3600000) } },
        });
        if (count >= 3) throw new Error("Too many enquiries. Try again later.");
        await tx.contactEnquiry.create({ data });
      },
      { isolationLevel: "Serializable" },
    );
    return { success: true };
  });
export const getWorkspaceSettings = createServerFn({ method: "GET" }).handler(async () => {
  const t = await requireTenantContext(),
    db = getPrisma(),
    admin = hasOrganizationRole(t.role, ADMIN_ROLES);
  const [organization, members, invitations, payments] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: t.organizationId },
      select: { id: true, name: true, slug: true, demoPlan: true },
    }),
    db.member.findMany({
      where: { organizationId: t.organizationId },
      select: {
        id: true,
        role: true,
        user: { select: { id: true, name: true, email: true, disabledAt: true } },
      },
      take: 250,
      orderBy: { createdAt: "asc" },
    }),
    admin
      ? db.invitation.findMany({
          where: { organizationId: t.organizationId, status: "pending" },
          select: { id: true, email: true, role: true, expiresAt: true },
          take: 100,
        })
      : [],
    admin
      ? db.demoPayment.findMany({
          where: { organizationId: t.organizationId },
          orderBy: { createdAt: "desc" },
          take: 30,
        })
      : [],
  ]);
  return {
    organization,
    members: members.map((m) => ({
      ...m,
      user: { ...m.user, disabledAt: m.user.disabledAt?.toISOString() ?? null },
    })),
    invitations: invitations.map((i) => ({ ...i, expiresAt: i.expiresAt.toISOString() })),
    payments: payments.map((p) => ({
      ...p,
      amount: p.amount.toString(),
      createdAt: p.createdAt.toISOString(),
    })),
    admin,
  };
});
export const simulatePlan = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({ plan: z.enum(["FREE", "TEAM", "STUDIO"]) })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    const t = await requireTenantContext();
    requireOrganizationRole(t, ADMIN_ROLES);
    return getPrisma().$transaction(
      async (tx) => {
        const org = await tx.organization.findUniqueOrThrow({
          where: { id: t.organizationId },
          select: { demoPlan: true },
        });
        if (org.demoPlan === data.plan) return { changed: false };
        await tx.organization.update({
          where: { id: t.organizationId },
          data: { demoPlan: data.plan },
        });
        await tx.demoPayment.create({
          data: { organizationId: t.organizationId, plan: data.plan, amount: money[data.plan] },
        });
        await tx.auditLog.create({
          data: {
            organizationId: t.organizationId,
            actorId: t.userId,
            action: "billing.simulated",
            entityType: "Organization",
            entityId: t.organizationId,
            metadata: { plan: data.plan },
          },
        });
        return { changed: true };
      },
      { isolationLevel: "Serializable" },
    );
  });
export const listActivity = createServerFn({ method: "GET" }).handler(async () => {
  const t = await requireTenantContext();
  const rows = await getPrisma().auditLog.findMany({
    where: { organizationId: t.organizationId },
    orderBy: { createdAt: "desc" },
    take: 15,
    select: {
      id: true,
      action: true,
      entityType: true,
      createdAt: true,
      actor: { select: { name: true } },
    },
  });
  return rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));
});
export const getAdminData = createServerFn({ method: "GET" }).handler(async () => {
  await requirePlatformAdmin();
  const db = getPrisma();
  const [users, organizations, enquiries, payments, counts] = await Promise.all([
    db.user.findMany({
      take: 200,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        disabledAt: true,
        createdAt: true,
      },
    }),
    db.organization.findMany({
      take: 200,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        demoPlan: true,
        disabledAt: true,
        _count: { select: { members: true, events: true } },
      },
    }),
    db.contactEnquiry.findMany({ take: 200, orderBy: { createdAt: "desc" } }),
    db.demoPayment.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      include: { organization: { select: { name: true } } },
    }),
    Promise.all([
      db.user.count(),
      db.organization.count(),
      db.event.count(),
      db.contactEnquiry.count({ where: { status: "NEW" } }),
    ]),
  ]);
  return {
    users: users.map((u) => ({
      ...u,
      disabledAt: u.disabledAt?.toISOString() ?? null,
      createdAt: u.createdAt.toISOString(),
    })),
    organizations: organizations.map((o) => ({
      ...o,
      disabledAt: o.disabledAt?.toISOString() ?? null,
    })),
    enquiries: enquiries.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    })),
    payments: payments.map((p) => ({
      ...p,
      amount: p.amount.toString(),
      createdAt: p.createdAt.toISOString(),
    })),
    counts,
  };
});
export const administer = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({
        kind: z.enum(["user", "organization", "enquiry"]),
        id,
        status: z.enum(["enabled", "disabled", "NEW", "REVIEWED", "CLOSED"]),
      })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    const actor = await requirePlatformAdmin();
    await getPrisma().$transaction(async (tx) => {
      if (data.kind === "enquiry") {
        if (!["NEW", "REVIEWED", "CLOSED"].includes(data.status))
          throw new Error("Invalid status.");
        await tx.contactEnquiry.update({ where: { id: data.id }, data: { status: data.status } });
      } else {
        if (!["enabled", "disabled"].includes(data.status)) throw new Error("Invalid status.");
        const disabledAt = data.status === "disabled" ? new Date() : null;
        if (data.kind === "user") {
          const u = await tx.user.findUniqueOrThrow({
            where: { id: data.id },
            select: { platformRole: true },
          });
          if (u.platformRole === "PLATFORM_ADMIN" || data.id === actor.id)
            throw new Error("Platform administrators cannot be suspended here.");
          await tx.user.update({ where: { id: data.id }, data: { disabledAt } });
          if (disabledAt) await tx.session.deleteMany({ where: { userId: data.id } });
        } else {
          await tx.organization.update({ where: { id: data.id }, data: { disabledAt } });
          if (disabledAt)
            await tx.session.updateMany({
              where: { activeOrganizationId: data.id },
              data: { activeOrganizationId: null },
            });
        }
      }
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          action: "platform." + data.status,
          entityType: data.kind,
          entityId: data.id,
        },
      });
    });
    return { success: true };
  });
const MAX_FILE = 1024 * 1024,
  MAX_TOTAL = 20 * MAX_FILE;
export const listDocuments = createServerFn({ method: "GET" }).handler(async () => {
  const t = await requireTenantContext(),
    db = getPrisma();
  const [rows, total] = await Promise.all([
    db.document.findMany({
      where: { organizationId: t.organizationId },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        fileName: true,
        mimeType: true,
        sizeBytes: true,
        category: true,
        createdAt: true,
      },
    }),
    db.document.aggregate({
      where: { organizationId: t.organizationId },
      _sum: { sizeBytes: true },
    }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      sizeBytes: Number(r.sizeBytes),
      createdAt: r.createdAt.toISOString(),
    })),
    used: Number(total._sum.sizeBytes ?? 0),
    limit: MAX_TOTAL,
    canWrite: hasOrganizationRole(t.role, OPERATOR_ROLES),
    canDelete: hasOrganizationRole(t.role, ADMIN_ROLES),
  };
});
export const uploadDocument = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({
        fileName: z.string().trim().min(1).max(160),
        mimeType: z.enum(["application/pdf", "image/png", "image/jpeg"]),
        base64: z
          .string()
          .max(Math.ceil(MAX_FILE / 3) * 4)
          .regex(/^[A-Za-z0-9+/]+={0,2}$/),
        category: z.string().max(80),
      })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    const t = await requireTenantContext();
    requireOrganizationRole(t, OPERATOR_ROLES);
    const bytes = Buffer.from(data.base64, "base64");
    if (bytes.length > MAX_FILE || !bytes.length) throw new Error("Files must be 1 MB or smaller.");
    const signature =
      data.mimeType === "application/pdf"
        ? bytes.subarray(0, 5).toString() === "%PDF-"
        : data.mimeType === "image/png"
          ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
          : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!signature) throw new Error("File content does not match its type.");
    const ext =
      data.mimeType === "application/pdf"
        ? ".pdf"
        : data.mimeType === "image/png"
          ? ".png"
          : ".jpg";
    const fileName =
      data.fileName.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/\.[^.]*$/, "") + ext;
    await getPrisma().$transaction(
      async (tx) => {
        const total = await tx.document.aggregate({
          where: { organizationId: t.organizationId },
          _sum: { sizeBytes: true },
        });
        if (Number(total._sum.sizeBytes ?? 0) + bytes.length > MAX_TOTAL)
          throw new Error("Workspace storage limit reached.");
        const d = await tx.document.create({
          data: {
            organizationId: t.organizationId,
            uploadedById: t.userId,
            fileName,
            mimeType: data.mimeType,
            sizeBytes: BigInt(bytes.length),
            storageKey: randomUUID(),
            payload: new Uint8Array(bytes),
            category: data.category,
          },
        });
        await tx.auditLog.create({
          data: {
            organizationId: t.organizationId,
            actorId: t.userId,
            action: "document.uploaded",
            entityType: "Document",
            entityId: d.id,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    return { success: true };
  });
export const downloadDocument = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => z.object({ id }).strict().parse(x))
  .handler(async ({ data }) => {
    const t = await requireTenantContext();
    const d = await getPrisma().document.findFirst({
      where: { id: data.id, organizationId: t.organizationId },
      select: { payload: true, fileName: true, mimeType: true },
    });
    if (!d?.payload) throw new Error("File unavailable.");
    return {
      fileName: d.fileName,
      mimeType: d.mimeType,
      base64: Buffer.from(d.payload).toString("base64"),
    };
  });
export const removeDocument = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => z.object({ id }).strict().parse(x))
  .handler(async ({ data }) => {
    const t = await requireTenantContext();
    requireOrganizationRole(t, ADMIN_ROLES);
    await getPrisma().$transaction(async (tx) => {
      const r = await tx.document.deleteMany({
        where: { id: data.id, organizationId: t.organizationId },
      });
      if (!r.count) throw new Error("File unavailable.");
      await tx.auditLog.create({
        data: {
          organizationId: t.organizationId,
          actorId: t.userId,
          action: "document.removed",
          entityType: "Document",
          entityId: data.id,
        },
      });
    });
    return { success: true };
  });

// Optional aggregate traffic counter. It does not use cookies or visitor identifiers.
const publicPages = [
  "/",
  "/features",
  "/solutions",
  "/pricing",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/cookies",
] as const;
let trafficMinute = 0,
  trafficWrites = 0;
export const recordPublicPageView = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({ path: z.enum(publicPages) })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    if (process.env["UTSAV_ENABLE_TRAFFIC"] !== "true") return { enabled: false };
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== trafficMinute) {
      trafficMinute = minute;
      trafficWrites = 0;
    }
    if (trafficWrites++ >= 100) return { enabled: true };
    const day = new Date();
    day.setUTCHours(0, 0, 0, 0);
    await getPrisma().publicPageView.upsert({
      where: { day_path: { day, path: data.path } },
      create: { day, path: data.path, views: 1 },
      update: { views: { increment: 1 } },
    });
    return { enabled: true };
  });
export const getPublicTraffic = createServerFn({ method: "GET" }).handler(async () => {
  await requirePlatformAdmin();
  const rows = await getPrisma().publicPageView.groupBy({
    by: ["path"],
    where: { day: { gte: new Date(Date.now() - 30 * 86400000) } },
    _sum: { views: true },
    orderBy: { _sum: { views: "desc" } },
  });
  return {
    enabled: process.env["UTSAV_ENABLE_TRAFFIC"] === "true",
    rows: rows.map((r) => ({ path: r.path, views: r._sum.views ?? 0 })),
  };
});
