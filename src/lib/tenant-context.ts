import { managedModeEnabled, managedAgencySlug, canAccessManagedMembership } from "./managed-access";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export type TenantContext = { userId: string; organizationId: string; role: string };
export const OPERATOR_ROLES = ["owner", "admin", "manager"] as const;
export const ADMIN_ROLES = ["owner", "admin"] as const;

export async function requireAccount() {
  const session = await getAuth().api.getSession({ headers: getRequestHeaders() });
  if (!session) throw new Error("Authentication required.");
  const user = await getPrisma().user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, platformRole: true, disabledAt: true },
  });
  if (!user || user.disabledAt) throw new Error("Account is unavailable.");
  return { user, session: session.session };
}

export async function requireTenantContext(): Promise<TenantContext> {
  const { user, session } = await requireAccount();
  const organizationId = session.activeOrganizationId;
  if (!organizationId) throw new Error("No active organization is selected.");
  const membership = await getPrisma().member.findUnique({
    where: { organizationId_userId: { organizationId, userId: user.id } },
    select: { role: true, ...(managedModeEnabled() ? { managedAccess: true } : {}), organization: { select: { disabledAt: true, ...(managedModeEnabled() ? { slug: true } : {}) } } },
  });
  if (!membership || membership.organization.disabledAt)
    throw new Error("You do not have access to this organization.");
  if (managedModeEnabled() && !canAccessManagedMembership(membership, managedAgencySlug()))
    throw new Error("UTSAV management staff approval required.");
  return { userId: user.id, organizationId, role: membership.role };
}

export function hasOrganizationRole(role: string, allowed: readonly string[]): boolean {
  return role
    .split(",")
    .map((r) => r.trim())
    .some((r) => allowed.includes(r));
}
export function requireOrganizationRole(
  context: TenantContext,
  allowedRoles: readonly string[],
): void {
  if (!hasOrganizationRole(context.role, allowedRoles))
    throw new Error("You do not have permission to perform this action.");
}
export async function requirePlatformAdmin() {
  const { user } = await requireAccount();
  if (user.platformRole !== "PLATFORM_ADMIN")
    throw new Error("Platform administrator access required.");
  return user;
}
