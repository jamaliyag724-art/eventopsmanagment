import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  dateRange,
  compareCounts,
  exportCell,
  formatCsv,
  rangeInput,
  roleInput,
  usersInput,
  activityInput,
  membershipsInput,
} from "@/lib/admin-v2.config";

const mocks = vi.hoisted(() => ({
  guard: vi.fn(),
  db: vi.fn(),
  find: vi.fn(),
  count: vi.fn(),
  raw: vi.fn(),
  traffic: vi.fn(),
  transaction: vi.fn(),
  membership: vi.fn(),
  update: vi.fn(),
  audit: vi.fn(),
}));
vi.mock("@/lib/tenant-context", () => ({ requirePlatformAdmin: mocks.guard }));
vi.mock("@/lib/db", () => ({ getPrisma: mocks.db }));
import {
  readAdminOverview,
  readAdminTrends,
  readAdminFinance,
  readAdminUsers,
  readAdminMemberships,
  changeAdminMembershipRole,
  readAdminActivity,
} from "@/lib/admin-v2.server";

const userFilter = { page: 1, search: "test", status: "active", role: "USER" } as const;
const roleChange = { membershipId: "membership", expectedRole: "member", role: "manager" } as const;
const normalMember = {
  id: "membership",
  userId: "user",
  organizationId: "org",
  role: "member",
  user: { platformRole: "USER", disabledAt: null },
  organization: { disabledAt: null },
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.guard.mockResolvedValue({ id: "platform-admin" });
  mocks.count.mockResolvedValue(0);
  mocks.find.mockResolvedValue([]);
  mocks.raw.mockResolvedValue([]);
  mocks.traffic.mockResolvedValue([]);
  mocks.membership.mockResolvedValue(normalMember);
  mocks.update.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async (fn) =>
    fn({
      member: { findUniqueOrThrow: mocks.membership, updateMany: mocks.update },
      auditLog: { create: mocks.audit },
    }),
  );
  mocks.db.mockReturnValue({
    user: { findMany: mocks.find, count: mocks.count },
    member: { findMany: mocks.find, count: mocks.count },
    auditLog: { findMany: mocks.find, count: mocks.count },
    publicPageView: { findMany: mocks.traffic },
    $queryRaw: mocks.raw,
    $transaction: mocks.transaction,
  });
});
describe("Admin inputs and reports", () => {
  it("uses UTC calendar days and exact range boundaries", () => {
    const r = dateRange(7, new Date("2026-12-31T23:59:00Z"));
    expect(r.keys).toEqual([
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
    ]);
    expect(r.previousStart.toISOString()).toBe("2026-12-18T00:00:00.000Z");
    expect(r.end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("does not invent growth for a zero baseline", () => {
    expect(compareCounts(10, 0)).toBeNull();
    expect(compareCounts(15, 10)).toBe(50);
    expect(compareCounts(0, 10)).toBe(-100);
  });
  it.each(["=1+2", " +SUM(A1)", "\t=cmd", "@X", "－1", "\nhello", "-2"])(
    "neutralizes spreadsheet formula text %j",
    (value) => {
      expect(exportCell(value)).toBe('"' + "'" + value + '"');
    },
  );
  it("escapes CSV quotes, commas and new lines", () => {
    expect(
      formatCsv([
        ["a", 'hi,"there"'],
        ["x", "line\nline"],
      ]),
    ).toBe('\uFEFF"a","hi,""there"""\r\n"x","line\nline"');
  });
  it("bounds and validates filters instead of accepting arbitrary querying", () => {
    expect(rangeInput.safeParse({ days: 365 }).success).toBe(false);
    expect(usersInput.safeParse({ ...userFilter, page: -1 }).success).toBe(false);
    expect(usersInput.safeParse({ ...userFilter, search: "a".repeat(151) }).success).toBe(false);
    expect(membershipsInput.safeParse({ userId: "a", page: 10001 }).success).toBe(false);
    expect(activityInput.safeParse({ page: 0, search: "", kind: "secret" }).success).toBe(false);
    expect(roleInput.safeParse({ ...roleChange, role: "owner" }).success).toBe(false);
    expect(roleInput.safeParse({ ...roleChange, role: "PLATFORM_ADMIN" }).success).toBe(false);
  });
});

describe("Admin access and queries", () => {
  it.each([
    ["overview", () => readAdminOverview()],
    ["trends", () => readAdminTrends(7)],
    ["finance", () => readAdminFinance()],
    ["users", () => readAdminUsers(userFilter)],
    ["memberships", () => readAdminMemberships({ userId: "user", page: 0 })],
    ["role update", () => changeAdminMembershipRole(roleChange)],
    ["activity", () => readAdminActivity({ page: 0, search: "", kind: "all" })],
  ] as const)("blocks %s before querying when not an administrator", async (_, fn) => {
    mocks.guard.mockRejectedValue(new Error("Platform administrator access required."));
    await expect(fn()).rejects.toThrow("administrator access required");
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it("selects safe user fields and applies the same filter to list and count", async () => {
    await readAdminUsers(userFilter);
    const args = mocks.find.mock.calls[0]?.[0];
    expect(args.take).toBe(25);
    expect(args.skip).toBe(25);
    expect(args.where).toMatchObject({ disabledAt: null, platformRole: "USER" });
    expect(mocks.count).toHaveBeenCalledWith({ where: args.where });
    expect(Object.keys(args.select).sort()).toEqual([
      "_count",
      "createdAt",
      "disabledAt",
      "email",
      "id",
      "name",
      "platformRole",
    ]);
  });
  it("excludes audit metadata, IP addresses and secrets", async () => {
    await readAdminActivity({ page: 0, search: "", kind: "platform" });
    const args = mocks.find.mock.calls[0]?.[0];
    expect(args.where.action).toEqual({ startsWith: "platform." });
    expect(Object.keys(args.select).sort()).toEqual([
      "action",
      "actor",
      "createdAt",
      "entityType",
      "id",
      "organization",
    ]);
  });
  it("returns zero-filled trends and meaningful comparisons", async () => {
    const { keys, previousStart } = dateRange(7);
    const current = keys[0]!;
    const previous = previousStart.toISOString().slice(0, 10);
    mocks.raw.mockResolvedValue([
      { day: current, count: 2n },
      { day: previous, count: 1n },
    ]);
    mocks.traffic.mockResolvedValue([
      { day: new Date(current), path: "/", views: 8 },
      { day: new Date(current), path: "/features", views: 2 },
      { day: new Date(previous), path: "/", views: 5 },
    ]);
    const result = await readAdminTrends(7);
    expect(result.series).toHaveLength(7);
    expect(result.series[0]).toEqual({ day: current, views: 10, registrations: 2 });
    expect(result.series[1]?.views).toBe(0);
    expect(result.viewChange).toBe(100);
    expect(result.signupChange).toBe(100);
    expect(result.paths).toEqual([
      { path: "/", count: 8 },
      { path: "/features", count: 2 },
    ]);
    expect(mocks.traffic.mock.calls[0]?.[0].take).toBe(126);
  });
  it("uses matching budget scope for paid utilization and separates simulation", async () => {
    const budget = vi.fn().mockResolvedValue({ _sum: { budget: 1000 }, _count: { _all: 2 } });
    const paid = vi.fn().mockResolvedValue({ _sum: { amount: 1200 } });
    const expense = vi
      .fn()
      .mockResolvedValue([{ status: "PAID", _sum: { amount: 1500 }, _count: { _all: 3 } }]);
    const sponsors = vi.fn().mockResolvedValue([]);
    const demo = vi.fn().mockResolvedValue({ _sum: { amount: 999 }, _count: { _all: 1 } });
    mocks.db.mockReturnValue({
      event: { aggregate: budget, count: mocks.count },
      expense: { groupBy: expense, aggregate: paid, count: mocks.count },
      sponsorship: { groupBy: sponsors, count: mocks.count },
      demoPayment: { aggregate: demo },
    });
    const result = await readAdminFinance();
    expect(result.utilization).toBe(120);
    expect(result.paidAgainstBudget).toBe(1200);
    expect(result.expenses[0]?.amount).toBe(1500);
    expect(result.demo.amount).toBe(999);
    expect(paid.mock.calls[0]?.[0].where.event).toEqual(budget.mock.calls[0]?.[0].where);
    expect(expense.mock.calls[0]?.[0].where.currency).toBe("INR");
    expect(demo.mock.calls[0]?.[0].where.status).toBe("SIMULATED");
  });
  it("reports no utilization when budget is zero", async () => {
    mocks.db.mockReturnValue({
      event: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { budget: null }, _count: { _all: 0 } }),
        count: mocks.count,
      },
      expense: {
        groupBy: vi.fn().mockResolvedValue([]),
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: null } }),
        count: mocks.count,
      },
      sponsorship: { groupBy: vi.fn().mockResolvedValue([]), count: mocks.count },
      demoPayment: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: null }, _count: { _all: 0 } }),
      },
    });
    expect((await readAdminFinance()).utilization).toBeNull();
  });
});
describe("Protected membership changes", () => {
  it.each([
    { role: "owner" },
    { role: "owner,admin" },
    { role: "manager" },
    { userId: "platform-admin" },
    { user: { platformRole: "PLATFORM_ADMIN", disabledAt: null } },
    { user: { platformRole: "USER", disabledAt: new Date() } },
    { organization: { disabledAt: new Date() } },
  ])("rejects protected or stale membership %j", async (override) => {
    mocks.membership.mockResolvedValue({ ...normalMember, ...override });
    await expect(changeAdminMembershipRole(roleChange)).rejects.toThrow(
      "Membership cannot be modified",
    );
    expect(mocks.update).not.toHaveBeenCalled();
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("updates exactly the expected membership and audits the change within one transaction", async () => {
    expect(await changeAdminMembershipRole(roleChange)).toEqual({ changed: true });
    expect(mocks.transaction.mock.calls[0]?.[1]).toEqual({ isolationLevel: "Serializable" });
    expect(mocks.update.mock.calls[0]?.[0]).toMatchObject({
      where: { id: "membership", role: "member" },
      data: { role: "manager" },
    });
    expect(mocks.audit.mock.calls[0]?.[0].data).toMatchObject({
      actorId: "platform-admin",
      organizationId: "org",
      action: "platform.membership.role_changed",
      metadata: { previousRole: "member", role: "manager" },
    });
  });
  it("does not create an audit record for a stale update", async () => {
    mocks.update.mockResolvedValue({ count: 0 });
    await expect(changeAdminMembershipRole(roleChange)).rejects.toThrow("Membership changed");
    expect(mocks.audit).not.toHaveBeenCalled();
  });
  it("rejects an owner role even if the input validator is bypassed", async () => {
    await expect(
      changeAdminMembershipRole({ ...roleChange, role: "owner" as never }),
    ).rejects.toThrow("Invalid role");
    expect(mocks.transaction).not.toHaveBeenCalled();
  });
});
