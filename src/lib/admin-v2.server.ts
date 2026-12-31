import { getPrisma } from "./db";
import { requirePlatformAdmin } from "./tenant-context";
import type { Prisma } from "@/generated/prisma/client";
import {
  dateRange,
  compareCounts,
  publicPaths,
  PAGE_SIZE,
  type TrendRange,
  type UsersInput,
  type MembershipsInput,
  type RoleInput,
  type ActivityInput,
} from "./admin-v2.config";
import { PLATFORM_DOCUMENT_BYTES, PLATFORM_DOCUMENT_COUNT } from "./documents.config";

export async function readAdminOverview() {
  await requirePlatformAdmin();
  const db = getPrisma();
  const [
    users,
    suspended,
    administrators,
    organizations,
    suspendedOrganizations,
    events,
    enquiries,
    storage,
    statuses,
    recent,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { disabledAt: { not: null } } }),
    db.user.count({ where: { platformRole: "PLATFORM_ADMIN", disabledAt: null } }),
    db.organization.count(),
    db.organization.count({ where: { disabledAt: { not: null } } }),
    db.event.count(),
    db.contactEnquiry.count({ where: { status: "NEW" } }),
    db.document.aggregate({ _sum: { sizeBytes: true }, _count: { _all: true } }),
    db.event.groupBy({ by: ["status"], _count: { _all: true }, orderBy: { status: "asc" } }),
    db.auditLog.findMany({
      take: 6,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        action: true,
        entityType: true,
        createdAt: true,
        actor: { select: { name: true } },
        organization: { select: { name: true } },
      },
    }),
  ]);
  return {
    users,
    suspended,
    administrators,
    organizations,
    suspendedOrganizations,
    events,
    enquiries,
    storage: {
      used: Number(storage._sum.sizeBytes ?? 0),
      count: storage._count._all,
      limit: PLATFORM_DOCUMENT_BYTES,
      countLimit: PLATFORM_DOCUMENT_COUNT,
    },
    statuses: statuses.map((s) => ({ status: s.status, count: s._count._all })),
    recent: recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })),
    checkedAt: new Date().toISOString(),
  };
}

export async function readAdminTrends(days: TrendRange) {
  await requirePlatformAdmin();
  const db = getPrisma();
  const { end, previousStart, keys } = dateRange(days);
  // Bound the database-side aggregation to at most 180 calendar days.
  // Prisma stores the current schema's timestamps as UTC timestamp(3).
  const [registrations, traffic] = await Promise.all([
    db.$queryRaw<{ day: string; count: bigint }[]>`
      SELECT to_char("createdAt"::date, 'YYYY-MM-DD') AS day, COUNT(*) AS count
      FROM "user" WHERE "createdAt" >= ${previousStart} AND "createdAt" < ${end}
      GROUP BY "createdAt"::date ORDER BY "createdAt"::date
    `,
    db.publicPageView.findMany({
      where: { day: { gte: previousStart, lt: end }, path: { in: [...publicPaths] } },
      select: { day: true, path: true, views: true },
      orderBy: [{ day: "asc" }, { path: "asc" }],
      take: days * 2 * publicPaths.length,
    }),
  ]);
  const reg = new Map(registrations.map((r) => [r.day, Number(r.count)]));
  const views = new Map<string, number>();
  const paths = new Map<string, number>();
  const startKey = keys[0]!;
  let previousViews = 0;
  for (const r of traffic) {
    const key = r.day.toISOString().slice(0, 10);
    views.set(key, (views.get(key) ?? 0) + r.views);
    if (key < startKey) previousViews += r.views;
    else paths.set(r.path, (paths.get(r.path) ?? 0) + r.views);
  }
  const series = keys.map((day) => ({
    day,
    views: views.get(day) ?? 0,
    registrations: reg.get(day) ?? 0,
  }));
  const pageViews = series.reduce((n, r) => n + r.views, 0);
  const signups = series.reduce((n, r) => n + r.registrations, 0);
  const previousSignups = registrations
    .filter((r) => r.day < startKey)
    .reduce((n, r) => n + Number(r.count), 0);
  return {
    days,
    series,
    pageViews,
    signups,
    previousViews,
    previousSignups,
    viewChange: compareCounts(pageViews, previousViews),
    signupChange: compareCounts(signups, previousSignups),
    paths: [...paths]
      .map(([path, count]) => ({ path, count }))
      .sort((a, b) => b.count - a.count || a.path.localeCompare(b.path)),
    enabled: process.env["UTSAV_ENABLE_TRAFFIC"] === "true",
    checkedAt: new Date().toISOString(),
  };
}

export async function readAdminFinance() {
  await requirePlatformAdmin();
  const db = getPrisma();
  const budgetScope = {
    currency: "INR",
    status: { not: "CANCELLED" },
    budget: { gt: 0 },
  } satisfies Prisma.EventWhereInput;
  const [budget, expenses, linkedPaid, sponsors, payments, otherCurrency] = await Promise.all([
    db.event.aggregate({ where: budgetScope, _sum: { budget: true }, _count: { _all: true } }),
    db.expense.groupBy({
      by: ["status"],
      where: { currency: "INR" },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { status: "asc" },
    }),
    db.expense.aggregate({
      where: { currency: "INR", status: "PAID", event: budgetScope },
      _sum: { amount: true },
    }),
    db.sponsorship.groupBy({
      by: ["status"],
      where: { currency: "INR" },
      _sum: { amount: true },
      _count: { _all: true },
      orderBy: { status: "asc" },
    }),
    db.demoPayment.aggregate({
      where: { status: "SIMULATED" },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    Promise.all([
      db.event.count({ where: { currency: { not: "INR" } } }),
      db.expense.count({ where: { currency: { not: "INR" } } }),
      db.sponsorship.count({ where: { currency: { not: "INR" } } }),
    ]),
  ]);
  const totalBudget = Number(budget._sum.budget ?? 0);
  const paidAgainstBudget = Number(linkedPaid._sum.amount ?? 0);
  return {
    totalBudget,
    budgetedEvents: budget._count._all,
    paidAgainstBudget,
    utilization: totalBudget > 0 ? (paidAgainstBudget / totalBudget) * 100 : null,
    expenses: expenses.map((r) => ({
      status: r.status,
      count: r._count._all,
      amount: Number(r._sum.amount ?? 0),
    })),
    sponsors: sponsors.map((r) => ({
      status: r.status,
      count: r._count._all,
      amount: Number(r._sum.amount ?? 0),
    })),
    demo: { amount: Number(payments._sum.amount ?? 0), count: payments._count._all },
    otherCurrency: otherCurrency.reduce((a, b) => a + b, 0),
  };
}

export async function readAdminUsers(data: UsersInput) {
  await requirePlatformAdmin();
  const db = getPrisma();
  const where: Prisma.UserWhereInput = {
    ...(data.status === "active"
      ? { disabledAt: null }
      : data.status === "suspended"
        ? { disabledAt: { not: null } }
        : {}),
    ...(data.role !== "all" ? { platformRole: data.role } : {}),
    ...(data.search
      ? {
          OR: [
            { name: { contains: data.search, mode: "insensitive" } },
            { email: { contains: data.search, mode: "insensitive" } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.user.findMany({
      where,
      skip: data.page * PAGE_SIZE,
      take: PAGE_SIZE,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        disabledAt: true,
        createdAt: true,
        _count: { select: { memberships: true } },
      },
    }),
    db.user.count({ where }),
  ]);
  return {
    rows: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
      disabledAt: r.disabledAt?.toISOString() ?? null,
    })),
    total,
  };
}
export async function readAdminMemberships(data: MembershipsInput) {
  await requirePlatformAdmin();
  const db = getPrisma();
  const where = { userId: data.userId };
  const [rows, total] = await Promise.all([
    db.member.findMany({
      where,
      skip: data.page * PAGE_SIZE,
      take: PAGE_SIZE,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true, role: true, organization: { select: { name: true, disabledAt: true } } },
    }),
    db.member.count({ where }),
  ]);
  return {
    rows: rows.map((r) => ({
      id: r.id,
      role: r.role,
      organization: r.organization.name,
      suspended: !!r.organization.disabledAt,
    })),
    total,
  };
}

export async function changeAdminMembershipRole(data: RoleInput) {
  const actor = await requirePlatformAdmin();
  // Role-only updates to existing ordinary-user memberships. Protect owners,
  // custom/multi-role memberships, platform admins and suspended workspaces.
  if (
    !["member", "manager", "admin"].includes(data.role) ||
    !["member", "manager", "admin"].includes(data.expectedRole)
  )
    throw new Error("Invalid role.");
  return getPrisma().$transaction(
    async (tx) => {
      const member = await tx.member.findUniqueOrThrow({
        where: { id: data.membershipId },
        select: {
          id: true,
          userId: true,
          organizationId: true,
          role: true,
          user: { select: { platformRole: true, disabledAt: true } },
          organization: { select: { disabledAt: true } },
        },
      });
      if (
        member.role !== data.expectedRole ||
        member.userId === actor.id ||
        member.user.platformRole !== "USER" ||
        member.user.disabledAt ||
        member.organization.disabledAt
      )
        throw new Error("Membership cannot be modified. Refresh and check its status.");
      if (member.role === data.role) return { changed: false };
      const result = await tx.member.updateMany({
        where: {
          id: member.id,
          role: data.expectedRole,
          user: { platformRole: "USER", disabledAt: null },
          organization: { disabledAt: null },
        },
        data: { role: data.role },
      });
      if (result.count !== 1) throw new Error("Membership changed. Refresh and try again.");
      await tx.auditLog.create({
        data: {
          actorId: actor.id,
          organizationId: member.organizationId,
          action: "platform.membership.role_changed",
          entityType: "Member",
          entityId: member.id,
          metadata: { previousRole: member.role, role: data.role },
        },
      });
      return { changed: true };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function readAdminActivity(data: ActivityInput) {
  await requirePlatformAdmin();
  const db = getPrisma();
  const where: Prisma.AuditLogWhereInput = {
    ...(data.kind === "platform"
      ? { action: { startsWith: "platform." } }
      : data.kind === "workspace"
        ? { NOT: { action: { startsWith: "platform." } } }
        : {}),
    ...(data.search
      ? {
          OR: [
            { action: { contains: data.search, mode: "insensitive" } },
            { entityType: { contains: data.search, mode: "insensitive" } },
            { actor: { name: { contains: data.search, mode: "insensitive" } } },
            { organization: { name: { contains: data.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({
      where,
      skip: data.page * PAGE_SIZE,
      take: PAGE_SIZE,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true,
        action: true,
        entityType: true,
        createdAt: true,
        actor: { select: { name: true } },
        organization: { select: { name: true } },
      },
    }),
    db.auditLog.count({ where }),
  ]);
  return { rows: rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })), total };
}
