import { managedModeEnabled, managedAgencySlug } from "./managed-access";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

export type CurrentUserContext = {
  id: string;
  name: string;
  email: string;
  platformRole: string;
  managedMode?: boolean;
  activeOrganizationId: string | null;
  organizationRole: string | null;
  organizations: { id: string; name: string; role: string; demoPlan: string }[];
};

export const getCurrentUser = createServerFn({ method: "GET" }).handler(
  async (): Promise<CurrentUserContext | null> => {
    const session = await getAuth().api.getSession({ headers: getRequestHeaders() });
    if (!session) return null;
    const user = await getPrisma().user.findUnique({
      where: { id: session.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        platformRole: true,
        disabledAt: true,
        memberships: {
          where: { organization: { disabledAt: null, ...(managedModeEnabled() ? { slug: managedAgencySlug() } : {}) }, ...(managedModeEnabled() ? { managedAccess: true } : {}) },
          orderBy: { createdAt: "asc" },
          select: {
            role: true,
            organization: { select: { id: true, name: true, demoPlan: true } },
          },
        },
      },
    });
    if (!user || user.disabledAt) return null;
    const organizations = user.memberships.map((m) => ({ ...m.organization, role: m.role }));
    const active = organizations.find((o) => o.id === session.session.activeOrganizationId);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      platformRole: user.platformRole,
      managedMode: managedModeEnabled(),
      activeOrganizationId: active?.id ?? null,
      organizationRole: active?.role ?? null,
      organizations,
    };
  },
);
