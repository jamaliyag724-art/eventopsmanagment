import { z } from "zod";
export const staffChangeSchema = z
  .object({
    userId: z.string().trim().min(1).max(128),
    approved: z.boolean(),
    role: z.enum(["admin", "manager", "member"]).default("manager"),
  })
  .strict();
export const staffSearchSchema = z.object({
  search: z.string().trim().max(150).default(""),
  page: z.number().int().min(0).max(1000).default(0),
});
export const managedAgencySlug = () => process.env["UTSAV_MANAGED_AGENCY_SLUG"]?.trim() || "";
// Production is a managed event service, not a self-service SaaS. A missing
// or stale rollout flag must never restore legacy customer workspace access.
// Local tests/development without a configured agency may exercise legacy mode.
export const managedModeEnabled = () =>
  process.env["NODE_ENV"] === "production" ||
  process.env["VERCEL"] === "1" ||
  !!managedAgencySlug() ||
  process.env["UTSAV_MANAGED_MODE"] === "true";
export function targetAgencySlug(requested: string) {
  const configured = managedAgencySlug();
  if (!managedModeEnabled()) return requested || configured;
  // Public URL parameters cannot select another agency.
  return configured;
}
export function isOrganizationEndpoint(pathname: string) {
  try {
    const path = decodeURIComponent(pathname).toLowerCase().replace(/\/+$/, "");
    return /(?:^|\/)organization(?:\/|$)/.test(path);
  } catch {
    return true;
  }
}
export function canAccessManagedMembership(
  member: {
    managedAccess?: boolean;
    organization: { slug?: string; disabledAt: Date | null };
  } | null,
  slug: string,
) {
  return (
    !!slug &&
    !!member?.managedAccess &&
    member.organization.slug === slug &&
    !member.organization.disabledAt
  );
}
