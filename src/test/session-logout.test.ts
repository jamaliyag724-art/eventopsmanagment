import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  signOut: vi.fn(),
  deleteMany: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({
  getAuth: () => ({ api: { getSession: mocks.getSession, signOut: mocks.signOut } }),
}));
vi.mock("@/lib/db", () => ({
  getPrisma: () => ({ session: { deleteMany: mocks.deleteMany } }),
}));

import { revokeCurrentSession } from "@/lib/session.server";

const headers = new Headers({ cookie: "signed-cookie-placeholder" });
const active = { session: { id: "verified-session" }, user: { id: "verified-user" } };

describe("verified session logout", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getSession.mockResolvedValueOnce(active).mockResolvedValue(null);
    mocks.deleteMany.mockResolvedValue({ count: 1 });
    mocks.signOut.mockResolvedValue({ success: true });
  });

  it("revokes only the authenticated session and verifies it is gone", async () => {
    await expect(revokeCurrentSession(headers)).resolves.toEqual({ success: true });
    expect(mocks.deleteMany).toHaveBeenCalledWith({
      where: { id: "verified-session", userId: "verified-user" },
    });
    expect(mocks.signOut).toHaveBeenCalledWith({ headers });
    expect(mocks.getSession).toHaveBeenCalledTimes(2);
    expect(mocks.getSession).toHaveBeenLastCalledWith({
      headers,
      query: { disableCookieCache: true, disableRefresh: true },
    });
  });

  it("does not report successful logout when PostgreSQL revocation fails", async () => {
    mocks.deleteMany.mockRejectedValueOnce(new Error("Database unavailable"));
    await expect(revokeCurrentSession(headers)).rejects.toThrow("Database unavailable");
    expect(mocks.signOut).not.toHaveBeenCalled();
  });

  it("rejects a session that remains active even when signOut returns success", async () => {
    mocks.getSession.mockReset().mockResolvedValue(active);
    await expect(revokeCurrentSession(headers)).rejects.toThrow("Unable to terminate");
  });

  it("clears cookies without deleting any other session if already signed out", async () => {
    mocks.getSession.mockReset().mockResolvedValue(null);
    await expect(revokeCurrentSession(headers)).resolves.toEqual({ success: true });
    expect(mocks.deleteMany).not.toHaveBeenCalled();
    expect(mocks.signOut).toHaveBeenCalledWith({ headers });
  });

  it("fails if session verification is unavailable", async () => {
    mocks.getSession
      .mockReset()
      .mockResolvedValueOnce(active)
      .mockRejectedValueOnce(new Error("Verification unavailable"));
    await expect(revokeCurrentSession(headers)).rejects.toThrow("Verification unavailable");
  });
});
