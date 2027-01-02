import { randomUUID } from "node:crypto";
import { getPrisma } from "./db";
import { requireAccount, requirePlatformAdmin } from "./tenant-context";
import {
  managedAgencySlug,
  managedModeEnabled,
  type staffChangeSchema,
  type staffSearchSchema,
} from "./managed-access";
import type { z } from "zod";

export async function activateManagedWorkspace() {
  if (!managedModeEnabled()) throw new Error("Managed workspace mode is not enabled.");
  const { user, session } = await requireAccount();
  const slug = managedAgencySlug();
  if (!slug) throw new Error("Management console is not configured.");
  return getPrisma().$transaction(
    async (tx) => {
      const member = await tx.member.findFirst({
        where: { userId: user.id, managedAccess: true, organization: { slug, disabledAt: null } },
        select: { organizationId: true },
      });
      if (!member) throw new Error("Management staff approval required.");
      const result = await tx.session.updateMany({
        where: { id: session.id, userId: user.id, expiresAt: { gt: new Date() } },
        data: { activeOrganizationId: member.organizationId, activeTeamId: null },
      });
      if (!result.count) throw new Error("Sign in again.");
      return { success: true };
    },
    { isolationLevel: "Serializable" },
  );
}

export async function readManagedStaff(data: z.infer<typeof staffSearchSchema>) {
  const admin = await requirePlatformAdmin();
  const slug = managedAgencySlug();
  const unavailable = {
    organization: null,
    users: [],
    hasNext: false,
    enabled: managedModeEnabled(),
    ownApproved: false,
  };
  if (!slug) return unavailable;
  const db = getPrisma();
  const organization = await db.organization.findFirst({
    where: { slug, disabledAt: null },
    select: { id: true, name: true, slug: true },
  });
  if (!organization) return unavailable;
  // Independent of filters/pagination: the administrator's own authorization
  // must not disappear when searching for a different account.
  const ownMember = await db.member.findUnique({
    where: { organizationId_userId: { organizationId: organization.id, userId: admin.id } },
    select: { managedAccess: true },
  });
  const rows = await db.user.findMany({
    where: data.search
      ? {
          OR: [
            { name: { contains: data.search, mode: "insensitive" } },
            { email: { contains: data.search, mode: "insensitive" } },
          ],
        }
      : {},
    orderBy: [{ name: "asc" }, { id: "asc" }],
    skip: data.page * 20,
    take: 21,
    select: {
      id: true,
      name: true,
      email: true,
      disabledAt: true,
      platformRole: true,
      memberships: {
        where: { organizationId: organization.id },
        select: { role: true, managedAccess: true },
      },
    },
  });
  return {
    organization,
    enabled: managedModeEnabled(),
    ownApproved: ownMember?.managedAccess === true,
    hasNext: rows.length > 20,
    users: rows.slice(0, 20).map(({ memberships, ...u }) => ({
      ...u,
      approved: memberships[0]?.managedAccess ?? false,
      role: memberships[0]?.role ?? null,
    })),
  };
}
export async function changeManagedStaff(data: z.infer<typeof staffChangeSchema>) {
  const admin = await requirePlatformAdmin();
  const slug = managedAgencySlug();
  if (!slug) throw new Error("Configure the UTSAV organization first.");
  return getPrisma().$transaction(
    async (tx) => {
      const org = await tx.organization.findFirst({
        where: { slug, disabledAt: null },
        select: { id: true },
      });
      if (!org) throw new Error("Managed organization unavailable.");
      const user = await tx.user.findUnique({
        where: { id: data.userId },
        select: { id: true, disabledAt: true },
      });
      if (!user || (data.approved && user.disabledAt)) throw new Error("Account unavailable.");
      const key = { organizationId: org.id, userId: user.id };
      const previous = await tx.member.findUnique({
        where: { organizationId_userId: key },
        select: { role: true, managedAccess: true },
      });
      if (data.approved) {
        // Preserve legacy owner role rather than silently transferring ownership.
        const role = previous?.role.split(",").includes("owner") ? previous.role : data.role;
        await tx.member.upsert({
          where: { organizationId_userId: key },
          create: { ...key, id: randomUUID(), role, managedAccess: true },
          update: { role, managedAccess: true },
        });
      } else {
        await tx.member.updateMany({ where: key, data: { managedAccess: false } });
        await tx.session.updateMany({
          where: { userId: user.id, activeOrganizationId: org.id },
          data: { activeOrganizationId: null, activeTeamId: null },
        });
      }
      await tx.auditLog.create({
        data: {
          organizationId: org.id,
          actorId: admin.id,
          entityType: "ManagedStaff",
          entityId: user.id,
          action: data.approved ? "managed.staff.approved" : "managed.staff.revoked",
          metadata: { previous: previous?.managedAccess ?? false, role: data.role },
        },
      });
      return { success: true };
    },
    { isolationLevel: "Serializable" },
  );
}
