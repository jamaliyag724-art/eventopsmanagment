import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ManagedStaff } from "@/components/eventops/admin/managed-staff";

const api = vi.hoisted(() => ({
  list: vi.fn(),
  save: vi.fn(),
  enter: vi.fn(),
}));
vi.mock("@/lib/managed-access.functions", () => ({
  managedStaffList: api.list,
  saveManagedStaff: api.save,
  enterManagedWorkspace: api.enter,
}));
const base = {
  organization: { id: "org", name: "Utsav", slug: "utsav" },
  enabled: true,
  ownApproved: false,
  hasNext: false,
  users: [],
};
const mount = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ManagedStaff userId="platform-admin" />
    </QueryClientProvider>,
  );
beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue(base);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("managed staff approval entry point", () => {
  it("does not auto approve or expose operational navigation before explicit approval", async () => {
    mount();
    expect(await screen.findByText("Customer access restricted", { exact: false })).toBeVisible();
    expect(
      await screen.findByRole("button", { name: "Approve my management access" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Manage client requests" }),
    ).not.toBeInTheDocument();
    expect(api.save).not.toHaveBeenCalled();
  });
  it("requires confirmation and grants only the signed-in platform administrator", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    api.save.mockImplementation(async () => {
      api.list.mockResolvedValue({ ...base, ownApproved: true });
      return { success: true };
    });
    mount();
    const button = await screen.findByRole("button", { name: "Approve my management access" });
    fireEvent.click(button);
    expect(api.save).not.toHaveBeenCalled();
    confirm.mockReturnValue(true);
    fireEvent.click(button);
    await waitFor(() =>
      expect(api.save).toHaveBeenCalledWith({
        data: { userId: "platform-admin", approved: true, role: "admin" },
      }),
    );
    expect(await screen.findByRole("button", { name: "Manage client requests" })).toBeVisible();
  });
  it("fails closed when the agency is not configured", async () => {
    api.list.mockResolvedValue({ ...base, organization: null });
    mount();
    expect(await screen.findByText(/Set UTSAV_MANAGED_AGENCY_SLUG/)).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Approve my management access" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Manage client requests" }),
    ).not.toBeInTheDocument();
  });
});
