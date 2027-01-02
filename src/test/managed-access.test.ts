import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canAccessManagedMembership,
  isOrganizationEndpoint,
  targetAgencySlug,
  managedModeEnabled,
  staffChangeSchema,
} from "@/lib/managed-access";
import { publicationSchema } from "@/lib/client-publications";
afterEach(() => vi.unstubAllEnvs());
describe("managed mode policy", () => {
  it("requires explicit approval in the configured non-disabled agency", () => {
    const good = { managedAccess: true, organization: { slug: "utsav-staff", disabledAt: null } };
    expect(canAccessManagedMembership(good, "utsav-staff")).toBe(true);
    expect(canAccessManagedMembership({ ...good, managedAccess: false }, "utsav-staff")).toBe(
      false,
    );
    expect(canAccessManagedMembership(good, "different")).toBe(false);
    expect(canAccessManagedMembership(good, "")).toBe(false);
    expect(
      canAccessManagedMembership(
        { ...good, organization: { ...good.organization, disabledAt: new Date() } },
        "utsav-staff",
      ),
    ).toBe(false);
  });
  it("blocks organization API paths, not sign-in/out or other auth requests", () => {
    for (const p of [
      "/api/auth/organization/create",
      "/api/auth/organization/set-active",
      "/api/auth/%6frganization/accept-invitation",
      "/api/auth/organization/list",
      "/api/auth/organization/",
    ])
      expect(isOrganizationEndpoint(p)).toBe(true);
    for (const p of ["/api/auth/sign-in/email", "/api/auth/sign-out", "/api/auth/get-session"])
      expect(isOrganizationEndpoint(p)).toBe(false);
  });
  it("cannot select an arbitrary intake organization in managed mode", () => {
    vi.stubEnv("UTSAV_MANAGED_MODE", "true");
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", "utsav-staff");
    expect(targetAgencySlug("other")).toBe("utsav-staff");
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", "");
    expect(targetAgencySlug("other")).toBe("");
    vi.stubEnv("UTSAV_MANAGED_MODE", "false");
    expect(targetAgencySlug("other")).toBe("other");
  });
  it("fails closed in production even with a false, missing or invalid legacy rollout flag", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", "");
    for (const flag of ["false", "", "invalid"]) {
      vi.stubEnv("UTSAV_MANAGED_MODE", flag);
      expect(managedModeEnabled()).toBe(true);
      expect(targetAgencySlug("other")).toBe("");
    }
  });
  it("enforces managed access when an agency is configured even with the old false flag", () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("UTSAV_MANAGED_MODE", "false");
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", "utsav-staff");
    expect(managedModeEnabled()).toBe(true);
    expect(targetAgencySlug("other")).toBe("utsav-staff");
  });
  it("rejects role escalation and tenant overrides and validates reports", () => {
    expect(
      staffChangeSchema.safeParse({ userId: "u", approved: true, role: "owner" }).success,
    ).toBe(false);
    expect(
      staffChangeSchema.safeParse({ userId: "u", approved: true, organizationId: "o" }).success,
    ).toBe(false);
    expect(publicationSchema.safeParse({ requestId: "r", title: "Report" }).success).toBe(false);
    expect(
      publicationSchema.safeParse({ requestId: "r", title: "Report", body: "a".repeat(4001) })
        .success,
    ).toBe(false);
    expect(
      publicationSchema.parse({ requestId: "r", title: "  Report ", body: "  Update " }).title,
    ).toBe("Report");
  });
});
