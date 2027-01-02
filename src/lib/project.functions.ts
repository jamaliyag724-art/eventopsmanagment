import { managedModeEnabled } from "./managed-access";
import { notifyEnquiry } from "./notifications.server";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPrisma } from "./db";
import { PUBLIC_PATHS } from "./public-seo";
import {
  contactEnquirySchema,
  CONTACT_EMAIL_HOURLY_CAP,
  CONTACT_GLOBAL_HOURLY_CAP,
  TRAFFIC_PATH_DAILY_CAP,
} from "./public-guardrails";
import {
  requireTenantContext,
  requireOrganizationRole,
  requirePlatformAdmin,
  hasOrganizationRole,
  ADMIN_ROLES,
} from "./tenant-context";

const id = z.string().min(1).max(160);
const money = { FREE: 0, TEAM: 999, STUDIO: 2499 } as const;
export const submitContactEnquiry = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => contactEnquirySchema.parse(x))
  .handler(async ({ data }) => {
    const db = getPrisma();
    const { website, ...enquiry } = data;
    if (website) throw new Error("Could not submit enquiry.");
    await db.$transaction(
      async (tx) => {
        const createdAt = { gte: new Date(Date.now() - 3600000) };
        const [count, total] = await Promise.all([
          tx.contactEnquiry.count({ where: { email: enquiry.email, createdAt } }),
          tx.contactEnquiry.count({ where: { createdAt } }),
        ]);
        if (count >= CONTACT_EMAIL_HOURLY_CAP || total >= CONTACT_GLOBAL_HOURLY_CAP)
          throw new Error("Too many enquiries. Try again later.");
        await tx.contactEnquiry.create({ data: enquiry });
      },
      { isolationLevel: "Serializable" },
    );
    await notifyEnquiry(enquiry.email);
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
      where: { organizationId: t.organizationId, ...(managedModeEnabled() ? { managedAccess: true } : {}) },
      select: {
        id: true,
        role: true,
        user: { select: { id: true, name: true, email: true, disabledAt: true } },
      },
      take: 250,
      orderBy: { createdAt: "asc" },
    }),
    admin && !managedModeEnabled()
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
        status: z.enum([
          "enabled",
          "disabled",
          "NEW",
          "REVIEWED",
          "CONTACTED",
          "DISCUSSION",
          "CONVERTED",
          "CLOSED",
        ]),
      })
      .strict()
      .parse(x),
  )
  .handler(async ({ data }) => {
    const actor = await requirePlatformAdmin();
    await getPrisma().$transaction(async (tx) => {
      if (data.kind === "enquiry") {
        if (
          !["NEW", "REVIEWED", "CONTACTED", "DISCUSSION", "CONVERTED", "CLOSED"].includes(
            data.status,
          )
        )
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
// Optional aggregate traffic counter. It does not use cookies or visitor identifiers.
let trafficMinute = 0,
  trafficWrites = 0;
export const recordPublicPageView = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) =>
    z
      .object({ path: z.enum(PUBLIC_PATHS) })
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
    // Atomic ceiling across serverless instances. Parameters are bound, never interpolated SQL.
    await getPrisma().$executeRaw`
      INSERT INTO "public_page_view" ("day", "path", "views")
      VALUES (${day}::date, ${data.path}, 1)
      ON CONFLICT ("day", "path") DO UPDATE
      SET "views" = "public_page_view"."views" + 1
      WHERE "public_page_view"."views" < ${TRAFFIC_PATH_DAILY_CAP}
    `;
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
