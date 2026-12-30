import { beforeEach, describe, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({ session: vi.fn(), user: vi.fn(), member: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => new Headers() }));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: { getSession: mock.session } }) }));
vi.mock("@/lib/db", () => ({
  getPrisma: () => ({ user: { findUnique: mock.user }, member: { findUnique: mock.member } }),
}));
import {
  requireTenantContext,
  requirePlatformAdmin,
  requireOrganizationRole,
} from "@/lib/tenant-context";
import { csvCell, recordDefinitions, moduleResources } from "@/lib/records.config";
describe("tenant and platform authorization", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.session.mockResolvedValue({
      user: { id: "user-a" },
      session: { activeOrganizationId: "org-a" },
    });
    mock.user.mockResolvedValue({
      id: "user-a",
      name: "A",
      email: "a@example.test",
      platformRole: "USER",
      disabledAt: null,
    });
    mock.member.mockResolvedValue({ role: "manager", organization: { disabledAt: null } });
  });
  it("rejects absent sessions", async () => {
    mock.session.mockResolvedValue(null);
    await expect(requireTenantContext()).rejects.toThrow("Authentication required");
  });
  it("rejects disabled accounts", async () => {
    mock.user.mockResolvedValue({ id: "user-a", disabledAt: new Date() });
    await expect(requireTenantContext()).rejects.toThrow("Account is unavailable");
  });
  it("rejects missing membership for active tenant", async () => {
    mock.member.mockResolvedValue(null);
    await expect(requireTenantContext()).rejects.toThrow("do not have access");
  });
  it("rejects suspended organization", async () => {
    mock.member.mockResolvedValue({ role: "owner", organization: { disabledAt: new Date() } });
    await expect(requireTenantContext()).rejects.toThrow("do not have access");
  });
  it("looks up session tenant and verified user, not client IDs", async () => {
    expect(await requireTenantContext()).toEqual({
      userId: "user-a",
      organizationId: "org-a",
      role: "manager",
    });
    expect(mock.member).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { organizationId_userId: { userId: "user-a", organizationId: "org-a" } },
      }),
    );
  });
  it("rejects normal user from platform admin", async () => {
    await expect(requirePlatformAdmin()).rejects.toThrow("administrator access required");
  });
  it("permits verified platform admin", async () => {
    mock.user.mockResolvedValue({ id: "user-a", platformRole: "PLATFORM_ADMIN", disabledAt: null });
    await expect(requirePlatformAdmin()).resolves.toMatchObject({ id: "user-a" });
  });
  it("enforces permitted roles", () => {
    expect(() =>
      requireOrganizationRole({ userId: "u", organizationId: "o", role: "member" }, [
        "owner",
        "admin",
      ]),
    ).toThrow("permission");
    expect(() =>
      requireOrganizationRole({ userId: "u", organizationId: "o", role: "manager,member" }, [
        "manager",
      ]),
    ).not.toThrow();
  });
});
describe("records metadata and CSV safety", () => {
  it("maps every defined resource to a module", () => {
    expect(new Set(Object.values(moduleResources).flat())).toEqual(
      new Set(Object.keys(recordDefinitions)),
    );
  });
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", "  =1", "\tformula", "\rformula"])(
    "escapes dangerous cell %s",
    (value) => expect(csvCell(value)).toBe("\"'" + value + '"'),
  );
  it("quotes embedded delimiters", () => expect(csvCell('a,"b"')).toBe('"a,""b"""'));
});
