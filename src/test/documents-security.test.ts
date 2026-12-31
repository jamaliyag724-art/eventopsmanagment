import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentListInput, DocumentUploadInput } from "@/lib/documents.config";
import {
  PLATFORM_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_BYTES,
  WORKSPACE_DOCUMENT_COUNT,
} from "@/lib/documents.config";

const mock = vi.hoisted(() => ({
  tenant: vi.fn(),
  admin: vi.fn(),
  db: vi.fn(),
  transaction: vi.fn(),
  findMany: vi.fn(),
  findFirst: vi.fn(),
  count: vi.fn(),
  aggregate: vi.fn(),
  event: vi.fn(),
  events: vi.fn(),
  create: vi.fn(),
  remove: vi.fn(),
  audit: vi.fn(),
  groupBy: vi.fn(),
  organizations: vi.fn(),
}));
vi.mock("@/lib/tenant-context", () => ({
  requireTenantContext: mock.tenant,
  requirePlatformAdmin: mock.admin,
  hasOrganizationRole: (role: string, allowed: string[]) => allowed.includes(role),
  requireOrganizationRole: (tenant: { role: string }, allowed: string[]) => {
    if (!allowed.includes(tenant.role)) throw new Error("permission denied");
  },
  ADMIN_ROLES: ["owner", "admin"],
  OPERATOR_ROLES: ["owner", "admin", "manager"],
}));
vi.mock("@/lib/db", () => ({ getPrisma: mock.db }));
import {
  readWorkspaceDocuments,
  storeWorkspaceDocument,
  readWorkspaceDocument,
  deleteWorkspaceDocument,
  readPlatformDocumentUsage,
} from "@/lib/documents.server";

const tenant = { organizationId: "org-a", userId: "user-a", role: "owner" };
const usage = (size = 0, count = 0) => ({
  _sum: { sizeBytes: BigInt(size) },
  _count: { _all: count },
});
const bytes = Buffer.from("%PDF-1.7\ndocument");
const input: DocumentUploadInput = {
  workspaceId: "org-a",
  fileName: "budget.pdf",
  mimeType: "application/pdf",
  base64: bytes.toString("base64"),
  category: "Finance",
  eventId: "event-a",
};
const list: DocumentListInput = {
  workspaceId: "org-a",
  search: "",
  event: "all",
  category: "all",
  mime: "all",
  page: 0,
};
const action = { workspaceId: "org-a", id: "doc-1" };
const database = {
  document: {
    findMany: mock.findMany,
    findFirst: mock.findFirst,
    aggregate: mock.aggregate,
    count: mock.count,
    create: mock.create,
    deleteMany: mock.remove,
    groupBy: mock.groupBy,
  },
  event: { findFirst: mock.event, findMany: mock.events },
  organization: { findMany: mock.organizations },
  auditLog: { create: mock.audit },
  $transaction: mock.transaction,
};
describe("tenant document security and quotas", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.tenant.mockResolvedValue(tenant);
    mock.admin.mockResolvedValue({ id: "platform-admin" });
    mock.db.mockReturnValue(database);
    mock.transaction.mockImplementation((fn) => fn(database));
    mock.findMany.mockResolvedValue([]);
    mock.findFirst.mockResolvedValue({
      fileName: "budget.pdf",
      mimeType: "application/pdf",
      payload: bytes,
    });
    mock.events.mockResolvedValue([]);
    mock.event.mockResolvedValue({ id: "event-a" });
    mock.create.mockResolvedValue({ id: "doc-1" });
    mock.remove.mockResolvedValue({ count: 1 });
    mock.aggregate.mockResolvedValue(usage());
    mock.count.mockResolvedValue(0);
    mock.groupBy.mockResolvedValue([]);
    mock.organizations.mockResolvedValue([]);
  });
  it("requires authenticated membership and an unchanged active workspace before DB access", async () => {
    mock.tenant.mockRejectedValueOnce(new Error("Authentication required"));
    await expect(readWorkspaceDocuments(list)).rejects.toThrow("Authentication required");
    await expect(storeWorkspaceDocument({ ...input, workspaceId: "org-b" })).rejects.toThrow(
      "Workspace changed",
    );
    expect(mock.db).not.toHaveBeenCalled();
  });
  it("scopes list, pagination, filters, availability and event choices; selects only metadata", async () => {
    mock.findMany
      .mockResolvedValueOnce([
        {
          id: "doc-1",
          fileName: "budget.pdf",
          mimeType: "application/pdf",
          sizeBytes: 12n,
          category: "Finance",
          createdAt: new Date("2026-12-30"),
          eventId: "event-a",
          event: { name: "Conference" },
          uploadedBy: { name: "Owner" },
        },
      ])
      .mockResolvedValueOnce([{ id: "doc-1" }]);
    const result = await readWorkspaceDocuments({
      ...list,
      search: "budget",
      event: "event-a",
      category: "Finance",
      page: 1,
    });
    const request = mock.findMany.mock.calls[0]?.[0];
    expect(request.where).toMatchObject({
      organizationId: "org-a",
      eventId: "event-a",
      category: "Finance",
    });
    expect(request.skip).toBe(20);
    expect(request.take).toBe(20);
    expect(mock.count).toHaveBeenCalledWith({ where: request.where });
    expect(request.select).not.toHaveProperty("payload");
    expect(request.select).not.toHaveProperty("storageKey");
    expect(mock.events.mock.calls[0]?.[0].where).toEqual({ organizationId: "org-a" });
    expect(mock.findMany.mock.calls[1]?.[0].where).toMatchObject({
      organizationId: "org-a",
      payload: null,
      id: { in: ["doc-1"] },
    });
    expect(result.rows[0]).toMatchObject({
      available: false,
      eventName: "Conference",
      sizeBytes: 12,
    });
  });
  it("denies member upload and manager deletion before writes", async () => {
    mock.tenant.mockResolvedValueOnce({ ...tenant, role: "member" });
    await expect(storeWorkspaceDocument(input)).rejects.toThrow("permission");
    mock.tenant.mockResolvedValueOnce({ ...tenant, role: "manager" });
    await expect(deleteWorkspaceDocument(action)).rejects.toThrow("permission");
    expect(mock.transaction).not.toHaveBeenCalled();
  });
  it("rejects nonexistent or cross-workspace event references", async () => {
    mock.event.mockResolvedValueOnce(null);
    await expect(storeWorkspaceDocument(input)).rejects.toThrow("Selected event");
    expect(mock.event).toHaveBeenCalledWith({
      where: { id: "event-a", organizationId: "org-a" },
      select: { id: true },
    });
    expect(mock.create).not.toHaveBeenCalled();
  });
  it("stores content and audit record atomically with server-derived organization/uploader", async () => {
    expect(await storeWorkspaceDocument(input)).toEqual({ id: "doc-1" });
    expect(mock.transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: "Serializable",
    });
    expect(mock.create.mock.calls[0]?.[0].data).toMatchObject({
      organizationId: "org-a",
      uploadedById: "user-a",
      eventId: "event-a",
      category: "Finance",
      sizeBytes: BigInt(bytes.length),
    });
    expect(mock.audit.mock.calls[0]?.[0].data).toMatchObject({
      action: "document.uploaded",
      entityId: "doc-1",
    });
    expect(mock.aggregate.mock.calls[0]?.[0].where).toEqual({ organizationId: "org-a" });
    expect(mock.aggregate.mock.calls[1]?.[0]).not.toHaveProperty("where");
  });
  it("enforces workspace and platform byte quotas", async () => {
    mock.aggregate.mockResolvedValueOnce(usage(WORKSPACE_DOCUMENT_BYTES));
    await expect(storeWorkspaceDocument(input)).rejects.toThrow("Workspace document storage limit");
    mock.aggregate
      .mockResolvedValueOnce(usage())
      .mockResolvedValueOnce(usage(PLATFORM_DOCUMENT_BYTES));
    await expect(storeWorkspaceDocument(input)).rejects.toThrow("Demo-wide storage limit");
    expect(mock.create).not.toHaveBeenCalled();
  });
  it("enforces record count caps to prevent many tiny uploads", async () => {
    mock.aggregate.mockResolvedValueOnce(usage(1000, WORKSPACE_DOCUMENT_COUNT));
    await expect(storeWorkspaceDocument(input)).rejects.toThrow("Workspace document storage limit");
    expect(mock.create).not.toHaveBeenCalled();
  });
  it("retries a serialization conflict by re-reading quotas", async () => {
    mock.transaction.mockRejectedValueOnce({ code: "P2034" });
    await expect(storeWorkspaceDocument(input)).resolves.toEqual({ id: "doc-1" });
    expect(mock.transaction).toHaveBeenCalledTimes(2);
    expect(mock.aggregate).toHaveBeenCalledTimes(2);
  });
  it("allows members to download only their workspace file and audits download", async () => {
    mock.tenant.mockResolvedValueOnce({ ...tenant, role: "member" });
    expect(await readWorkspaceDocument(action)).toEqual({
      fileName: "budget.pdf",
      base64: bytes.toString("base64"),
    });
    expect(mock.findFirst.mock.calls[0]?.[0].where).toEqual({
      id: "doc-1",
      organizationId: "org-a",
    });
    expect(mock.audit.mock.calls[0]?.[0].data.action).toBe("document.downloaded");
    mock.findFirst.mockResolvedValueOnce(null);
    await expect(readWorkspaceDocument(action)).rejects.toThrow("File unavailable");
  });
  it("deletes only the verified workspace file and writes an audit event", async () => {
    expect(await deleteWorkspaceDocument(action)).toEqual({ success: true });
    expect(mock.remove).toHaveBeenCalledWith({ where: { id: "doc-1", organizationId: "org-a" } });
    expect(mock.audit.mock.calls[0]?.[0].data.action).toBe("document.removed");
    mock.remove.mockResolvedValueOnce({ count: 0 });
    await expect(deleteWorkspaceDocument(action)).rejects.toThrow("File unavailable");
  });
  it("denies admin storage summary to normal users before DB access", async () => {
    mock.admin.mockRejectedValueOnce(new Error("administrator access required"));
    await expect(readPlatformDocumentUsage()).rejects.toThrow("administrator access required");
    expect(mock.db).not.toHaveBeenCalled();
  });
  it("provides platform metadata totals without retrieving payload or storage keys", async () => {
    mock.groupBy.mockResolvedValueOnce([
      { organizationId: "org-a", _sum: { sizeBytes: 123n }, _count: { _all: 2 } },
    ]);
    mock.organizations.mockResolvedValueOnce([{ id: "org-a", name: "Workspace A" }]);
    const summary = await readPlatformDocumentUsage();
    expect(summary.workspaces[0]).toEqual({
      id: "org-a",
      name: "Workspace A",
      used: 123,
      count: 2,
    });
    expect(mock.findMany).not.toHaveBeenCalled();
    expect(mock.findFirst).not.toHaveBeenCalled();
    expect(mock.count).toHaveBeenCalledWith({ where: { payload: null } });
  });
});
