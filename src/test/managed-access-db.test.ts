import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
const auth = vi.hoisted(() => ({ current: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => new Headers() }));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: { getSession: auth.current } }) }));
import { getPrisma } from "@/lib/db";
import { requireTenantContext } from "@/lib/tenant-context";
import {
  activateManagedWorkspace,
  changeManagedStaff,
  readManagedStaff,
} from "@/lib/managed-access.server";
import {
  readPublications,
  publishReport,
  downloadPublication,
  withdrawPublication,
} from "@/lib/client-publications.server";
import {
  submitRequest,
  setIntake,
  reviewRequest,
  sendQuote,
  respondToQuote,
  convertRequest,
} from "@/lib/client-workflow.server";
import { requestSchema, quoteSchema, decisionSchema } from "@/lib/client-workflow";
import { listClientInbox } from "@/lib/client-communication.server";
const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const s = randomUUID(),
  org = "managed-" + s,
  otherOrg = "other-" + s,
  admin = "admin-" + s,
  staff = "staff-" + s,
  client = "client-" + s,
  stranger = "stranger-" + s,
  users = [admin, staff, client, stranger];
const date = (d: number) => new Date(Date.now() + d * 86400000).toISOString();
const a = { side: "AGENCY" as const, userId: staff, organizationId: org },
  c = { side: "CUSTOMER" as const, userId: client },
  d = { side: "CUSTOMER" as const, userId: stranger };
function signIn(id: string, activeOrganizationId: string | null) {
  auth.current.mockResolvedValue({
    user: { id },
    session: { id: "session-" + id, userId: id, activeOrganizationId },
  });
}
describe.skipIf(!local)("managed operations on isolated postgres", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    // Reproduce the old production configuration from the customer screenshot.
    vi.stubEnv("UTSAV_MANAGED_MODE", "false");
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", org);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    vi.stubEnv("UTSAV_ENABLE_CLIENT_COMMUNICATION", "true");
    const db = getPrisma();
    await db.user.createMany({
      data: users.map((id) => ({
        id,
        name: id,
        email: id + "@example.test",
        platformRole: id === admin ? "PLATFORM_ADMIN" : "USER",
      })),
    });
    await db.organization.createMany({
      data: [
        { id: org, name: "Utsav", slug: org },
        { id: otherOrg, name: "Other", slug: otherOrg },
      ],
    });
    await db.member.createMany({
      data: [
        { id: "old-" + s, organizationId: org, userId: staff, role: "owner" },
        {
          id: "customer-" + s,
          organizationId: otherOrg,
          userId: client,
          role: "owner",
          managedAccess: true,
        },
      ],
    });
    await db.session.createMany({
      data: users.map((id) => ({
        id: "session-" + id,
        userId: id,
        token: "token-" + id,
        expiresAt: new Date(Date.now() + 86400000),
        activeOrganizationId: id === client ? otherOrg : org,
      })),
    });
    await setIntake(a, true);
    await setIntake({ organizationId: otherOrg, userId: staff }, true);
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({ where: { organizationId: { in: [org, otherOrg] } } });
    await db.organization.deleteMany({ where: { id: { in: [org, otherOrg] } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  it("denies legacy owners and other tenants, allows only admin approval and revokes immediately", async () => {
    signIn(staff, org);
    await expect(requireTenantContext()).rejects.toThrow("staff approval");
    await expect(activateManagedWorkspace()).rejects.toThrow("staff approval");
    await expect(
      changeManagedStaff({ userId: staff, approved: true, role: "admin" }),
    ).rejects.toThrow("administrator access");
    signIn(client, otherOrg);
    await expect(requireTenantContext()).rejects.toThrow("staff approval");
    signIn(admin, org);
    await changeManagedStaff({ userId: staff, approved: true, role: "admin" });
    signIn(staff, org);
    expect(await requireTenantContext()).toEqual({
      userId: staff,
      organizationId: org,
      role: "owner",
    });
    await activateManagedWorkspace();
    signIn(admin, org);
    await changeManagedStaff({ userId: staff, approved: false, role: "manager" });
    signIn(staff, org);
    await expect(requireTenantContext()).rejects.toThrow("staff approval");
    expect(
      (await getPrisma().session.findUnique({ where: { id: "session-" + staff } }))
        ?.activeOrganizationId,
    ).toBeNull();
    signIn(admin, org);
    await changeManagedStaff({ userId: staff, approved: true, role: "manager" });
  });
  it("requires explicit administrator approval, independently of search filters", async () => {
    signIn(admin, org);
    expect((await readManagedStaff({ search: "no-such-account", page: 0 })).ownApproved).toBe(
      false,
    );
    await expect(activateManagedWorkspace()).rejects.toThrow("staff approval");
    await changeManagedStaff({ userId: admin, approved: true, role: "admin" });
    expect((await readManagedStaff({ search: "no-such-account", page: 0 })).ownApproved).toBe(true);
    await activateManagedWorkspace();
    expect((await requireTenantContext()).role).toBe("admin");
    await changeManagedStaff({ userId: admin, approved: false, role: "admin" });
    await expect(activateManagedWorkspace()).rejects.toThrow("staff approval");
  });
  it("routes public intake to UTSAV and only publishes deliberately shared event files/reports", async () => {
    const input = requestSchema.parse({
      agency: "",
      title: "Customer event",
      eventType: "Wedding",
      startAt: date(5),
      endAt: date(6),
      city: "Ahmedabad",
      guestCount: 100,
      budgetPaise: 10000000,
      services: ["Catering"],
    });
    await expect(submitRequest(client, { ...input, agency: otherOrg })).rejects.toThrow(
      "through UTSAV",
    );
    const r = await submitRequest(client, input);
    await reviewRequest(a, { requestId: r.id, action: "review", note: "" });
    const p = await sendQuote(
      a,
      quoteSchema.parse({
        requestId: r.id,
        lines: [{ label: "Catering", amountPaise: 5000000 }],
        notes: "Scope",
        validUntil: date(3),
      }),
    );
    await respondToQuote(
      client,
      decisionSchema.parse({ requestId: r.id, proposalId: p.id, decision: "approve" }),
    );
    const { eventId } = await convertRequest(a, r.id);
    const db = getPrisma();
    const file = await db.document.create({
      data: {
        organizationId: org,
        eventId,
        uploadedById: staff,
        fileName: "client-report.pdf",
        mimeType: "application/pdf",
        sizeBytes: 4,
        storageKey: "file-" + s,
        payload: Buffer.from("file"),
      },
    });
    const internal = await db.document.create({
      data: {
        organizationId: org,
        eventId,
        uploadedById: staff,
        fileName: "private-cost.pdf",
        mimeType: "application/pdf",
        sizeBytes: 4,
        storageKey: "private-" + s,
        payload: Buffer.from("cost"),
      },
    });
    const unlinked = await db.document.create({
      data: {
        organizationId: org,
        uploadedById: staff,
        fileName: "unlinked.pdf",
        mimeType: "application/pdf",
        sizeBytes: 4,
        storageKey: "unlinked-" + s,
        payload: Buffer.from("file"),
      },
    });
    expect(await readPublications(c, r.id)).toEqual({ items: [], documents: [] });
    await expect(readPublications(d, r.id)).rejects.toThrow("not found");
    await expect(
      publishReport(
        { ...a, organizationId: otherOrg },
        { requestId: r.id, title: "Bad", body: "No", documentId: "" },
      ),
    ).rejects.toThrow("not found");
    await expect(
      publishReport(a, { requestId: r.id, title: "Bad", body: "", documentId: unlinked.id }),
    ).rejects.toThrow("belonging to this event");
    const shared = await publishReport(a, {
      requestId: r.id,
      title: "Delivery report",
      body: "Venue confirmed",
      documentId: file.id,
    });
    const reports = await readPublications(c, r.id);
    expect(reports.items).toHaveLength(1);
    expect(JSON.stringify(reports)).not.toContain(internal.fileName);
    expect(reports.items[0]).toMatchObject({
      title: "Delivery report",
      body: "Venue confirmed",
      document: { fileName: file.fileName },
    });
    await expect(downloadPublication(d, r.id, shared.id)).rejects.toThrow("not found");
    expect(await downloadPublication(c, r.id, shared.id)).toEqual({
      fileName: file.fileName,
      base64: Buffer.from("file").toString("base64"),
    });
    expect(
      (await listClientInbox(c, { page: 0, unreadOnly: false })).items.some(
        (i) => i.kind === "REPORT_PUBLISHED",
      ),
    ).toBe(true);
    await withdrawPublication(a, r.id, shared.id);
    expect((await readPublications(c, r.id)).items).toHaveLength(0);
    await expect(downloadPublication(c, r.id, shared.id)).rejects.toThrow("unavailable");
  }, 20000);
});
