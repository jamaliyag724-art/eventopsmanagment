import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ guard: vi.fn(), db: vi.fn(), find: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/tenant-context", () => ({ requirePlatformAdmin: mocks.guard }));
vi.mock("@/lib/db", () => ({ getPrisma: mocks.db }));
import { readPlatformRecords } from "@/lib/admin-records.server";
import { adminRecordKeys, adminRecordsInput } from "@/lib/admin-records.config";

describe("platform records", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.guard.mockResolvedValue({ id: "admin" });
    mocks.db.mockReturnValue({
      document: { findMany: mocks.find, count: mocks.count },
      invitation: { findMany: mocks.find, count: mocks.count },
      event: { findMany: mocks.find, count: mocks.count },
    });
    mocks.find.mockResolvedValue([]);
    mocks.count.mockResolvedValue(0);
  });
  it("rejects non-admin callers before querying platform data", async () => {
    mocks.guard.mockRejectedValue(new Error("Platform administrator access required."));
    await expect(readPlatformRecords({ resource: "events", page: 0, search: "" })).rejects.toThrow(
      "administrator access required",
    );
    expect(mocks.db).not.toHaveBeenCalled();
  });
  it("does not expose authentication tables or unbounded page requests", () => {
    for (const resource of ["accounts", "sessions", "verification", "account", "session"]) {
      expect(adminRecordKeys).not.toContain(resource);
      expect(adminRecordsInput.safeParse({ resource, page: 0, search: "" }).success).toBe(false);
    }
    expect(adminRecordsInput.safeParse({ resource: "events", page: -1, search: "" }).success).toBe(
      false,
    );
  });
  it("selects document metadata without payload or storage keys", async () => {
    mocks.find.mockResolvedValue([
      { id: "doc-1", fileName: "test.pdf", sizeBytes: 42n, organization: { name: "Workspace" } },
    ]);
    mocks.count.mockResolvedValue(1);
    const data = await readPlatformRecords({ resource: "documents", page: 0, search: "test" });
    const query = mocks.find.mock.calls[0]?.[0];
    expect(query.select).not.toHaveProperty("payload");
    expect(query.select).not.toHaveProperty("storageKey");
    expect(data.rows[0]?.["sizeBytes"]).toBe("42");
    expect(data.rows[0]?.["organization"]).toBe("Workspace");
    expect(data.total).toBe(1);
  });
  it("does not select invitation IDs or secrets", async () => {
    await readPlatformRecords({ resource: "invitations", page: 0, search: "" });
    expect(mocks.find.mock.calls[0]?.[0].select).not.toHaveProperty("id");
  });
  it("applies bounded pagination and the same search to counts and results", async () => {
    await readPlatformRecords({ resource: "events", page: 2, search: "conference" });
    const request = mocks.find.mock.calls[0]?.[0];
    expect(request.take).toBe(50);
    expect(request.skip).toBe(100);
    expect(mocks.count).toHaveBeenCalledWith({ where: request.where });
    expect(request.where.OR).toContainEqual({
      name: { contains: "conference", mode: "insensitive" },
    });
  });
});
