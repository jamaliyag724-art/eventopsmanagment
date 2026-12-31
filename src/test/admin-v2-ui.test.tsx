import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AdminUsersV2 } from "@/components/eventops/admin/admin-v2-accounts";
import { AdminTrends } from "@/components/eventops/admin/admin-v2-analytics";
import { dateRange } from "@/lib/admin-v2.config";

const m = vi.hoisted(() => ({
  users: vi.fn(),
  memberships: vi.fn(),
  role: vi.fn(),
  trends: vi.fn(),
  administer: vi.fn(),
}));
vi.mock("@/lib/admin-v2.functions", () => ({
  getAdminUsers: m.users,
  getAdminMemberships: m.memberships,
  setAdminMembershipRole: m.role,
  getAdminTrends: m.trends,
  getAdminOverview: vi.fn(),
  getAdminFinance: vi.fn(),
  getAdminActivity: vi.fn(),
}));
vi.mock("@/lib/project.functions", () => ({ administer: m.administer }));
const admin = {
  id: "admin",
  name: "Platform owner",
  email: "admin@example.test",
  platformRole: "PLATFORM_ADMIN",
  disabledAt: null,
  createdAt: "2026-12-30T00:00:00.000Z",
  _count: { memberships: 1 },
};
function wrapper(node: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return <QueryClientProvider client={client}>{node}</QueryClientProvider>;
}
beforeEach(() => {
  vi.resetAllMocks();
  m.users.mockResolvedValue({ rows: [admin], total: 1 });
  m.memberships.mockResolvedValue({
    rows: [{ id: "membership", role: "owner", organization: "Demo", suspended: false }],
    total: 1,
  });
  m.trends.mockImplementation(({ data: { days } }) =>
    Promise.resolve({
      days,
      series: dateRange(days).keys.map((day) => ({ day, views: 0, registrations: 0 })),
      pageViews: 0,
      signups: 0,
      previousViews: 0,
      previousSignups: 0,
      viewChange: null,
      signupChange: null,
      paths: [],
      enabled: false,
    }),
  );
});
afterEach(cleanup);
describe("Admin V2 UI", () => {
  it("shows protected platform administrators without a working suspend action", async () => {
    render(wrapper(<AdminUsersV2 userId="admin" search="" />));
    expect(await screen.findByText("Platform owner")).toBeVisible();
    expect(screen.getByRole("button", { name: "Suspend" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Memberships" }));
    expect(await screen.findByText("Protected")).toBeVisible();
    expect(
      screen.queryByRole("combobox", { name: "Workspace role for Demo" }),
    ).not.toBeInTheDocument();
  });
  it("sends account filters to the server", async () => {
    render(wrapper(<AdminUsersV2 userId="admin" search="owner" />));
    await screen.findByText("Platform owner");
    fireEvent.change(screen.getByRole("combobox", { name: "Account status" }), {
      target: { value: "suspended" },
    });
    await waitFor(() =>
      expect(m.users).toHaveBeenCalledWith({
        data: { page: 0, search: "owner", status: "suspended", role: "all" },
      }),
    );
  });
  it("shows traffic collection disabled and fetches selected period", async () => {
    render(wrapper(<AdminTrends userId="admin" />));
    expect(await screen.findByText("Traffic collection: disabled.")).toBeVisible();
    expect(screen.getByText("No recorded page views in this period.")).toBeVisible();
    fireEvent.change(screen.getByRole("combobox", { name: "Analytics date range" }), {
      target: { value: "7" },
    });
    await waitFor(() => expect(m.trends).toHaveBeenCalledWith({ data: { days: 7 } }));
  });
  it("renders a retryable failure instead of displaying fake user data", async () => {
    m.users.mockRejectedValue(new Error("not authorized"));
    render(wrapper(<AdminUsersV2 userId="admin" search="" />));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(screen.queryByText("Platform owner")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeVisible();
  });
});
