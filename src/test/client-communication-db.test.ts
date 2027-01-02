import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { requestSchema, quoteSchema, decisionSchema } from "@/lib/client-workflow";
import { setIntake, submitRequest, reviewRequest, sendQuote, respondToQuote, convertRequest } from "@/lib/client-workflow.server";
import { agencyServicePlan, updateServicePlan } from "@/lib/client-services.server";
import { serviceUpdateSchema } from "@/lib/client-services";
import { listClientInbox, listClientThread, sendClientMessage, markClientActivityRead, clientReminders, type CommunicationActor } from "@/lib/client-communication.server";

const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const s = randomUUID();
const users = ["operator", "staff", "customer", "stranger"].map(x => x + "-" + s);
const [operator, staff, customer, stranger] = users as [string, string, string, string];
const organizationId = "org-" + s, otherOrg = "other-" + s;
const agency = { organizationId, userId: operator };
const a: CommunicationActor = { side: "AGENCY", ...agency };
const second: CommunicationActor = { side: "AGENCY", organizationId, userId: staff };
const b: CommunicationActor = { side: "AGENCY", organizationId: otherOrg, userId: operator };
const c: CommunicationActor = { side: "CUSTOMER", userId: customer };
const d: CommunicationActor = { side: "CUSTOMER", userId: stranger };
const opts = { page: 0, unreadOnly: false };
const date = (days: number) => new Date(Date.now() + days * 86400000).toISOString();
describe.skipIf(!local)("isolated database client communication", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    vi.stubEnv("UTSAV_ENABLE_SERVICE_TRACKING", "true");
    vi.stubEnv("UTSAV_ENABLE_CLIENT_COMMUNICATION", "true");
    const db = getPrisma();
    await db.user.createMany({ data: users.map(id => ({ id, name: id, email: id + "@example.test" })) });
    await db.organization.createMany({ data: [{ id: organizationId, name: "Agency", slug: organizationId }, { id: otherOrg, name: "Other", slug: otherOrg }] });
    await setIntake(agency, true);
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({ where: { organizationId: { in: [organizationId, otherOrg] } } });
    await db.organization.deleteMany({ where: { id: { in: [organizationId, otherOrg] } } });
    await db.user.deleteMany({ where: { id: { in: users } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  const submit = () => submitRequest(customer, requestSchema.parse({
    agency: organizationId, title: "Communication wedding", eventType: "Wedding",
    startAt: date(5), endAt: date(6), city: "Ahmedabad", guestCount: 100,
    budgetPaise: 10000000, services: ["Catering"],
  }));
  it("delivers lifecycle alerts, private messages, reminders and independent read receipts", async () => {
    const { id: requestId } = await submit();
    expect(await listClientInbox(a, opts)).toMatchObject({ unread: 1, items: [{ kind: "REQUEST_SUBMITTED" }] });
    expect(await listClientInbox(c, opts)).toMatchObject({ unread: 0 });
    const thread = { requestId, page: 0 };
    await expect(listClientThread(d, thread)).rejects.toThrow("not found");
    await expect(listClientThread(b, thread)).rejects.toThrow("not found");
    await expect(sendClientMessage(d, { requestId, text: "Invalid" })).rejects.toThrow("not found");
    await expect(sendClientMessage(b, { requestId, text: "Invalid" })).rejects.toThrow("not found");
    await reviewRequest(agency, { requestId, action: "review", note: "" });
    const quote = () => sendQuote(agency, quoteSchema.parse({ requestId, lines: [{ label: "Catering", amountPaise: 9000000 }], notes: "Scope", validUntil: date(3) }));
    const p = await quote();
    expect((await clientReminders(c)).some(r => r.label === "Proposal expires")).toBe(true);
    expect((await listClientInbox(c, opts)).unread).toBe(2);
    await respondToQuote(customer, decisionSchema.parse({ requestId, proposalId: p.id, decision: "revise", note: "Adjust menu" }));
    const p2 = await quote();
    await respondToQuote(customer, decisionSchema.parse({ requestId, proposalId: p2.id, decision: "approve" }));
    const [e, e2] = await Promise.all([convertRequest(agency, requestId), convertRequest(agency, requestId)]);
    expect(e.eventId).toBe(e2.eventId);
    const plan = await agencyServicePlan(agency, requestId);
    const service = plan.items[0];
    if (!service) throw new Error("No service");
    await updateServicePlan(agency, serviceUpdateSchema.parse({ requestId, serviceId: service.id, version: service.version, status: "SOURCING", targetDate: date(2).slice(0, 10), customerUpdate: "Catering menu review", eventVendorId: "" }));
    const inbox = await listClientInbox(c, opts);
    expect(inbox.items.filter(x => x.kind === "EVENT_CREATED")).toHaveLength(1);
    expect(inbox.items.filter(x => x.kind === "SERVICE_PLAN_READY")).toHaveLength(1);
    expect(inbox.items.some(x => x.kind === "SERVICE_UPDATED")).toBe(true);
    expect((await clientReminders(c)).map(r => r.label)).toContain("Catering target");
    expect((await clientReminders(c)).map(r => r.label)).toContain("Event starts");
    expect(await clientReminders(d)).toEqual([]);
    const m = await sendClientMessage(c, { requestId, text: "Vegetarian food please" });
    const reply = await sendClientMessage(a, { requestId, text: "We will confirm the menu." });
    expect(await listClientInbox(b, opts)).toMatchObject({ unread: 0 });
    expect(await listClientInbox(d, opts)).toMatchObject({ unread: 0 });
    expect((await listClientThread(c, thread)).items.find(x => x.id === reply.id)).toMatchObject({ incoming: true, unread: true, detail: "We will confirm the menu." });
    expect((await listClientThread(c, thread)).items.find(x => x.id === m.id)).not.toHaveProperty("actorId");
    await expect(markClientActivityRead(b, [m.id])).rejects.toThrow("not found");
    await expect(markClientActivityRead(c, [m.id])).rejects.toThrow("not found");
    const before = (await listClientInbox(a, opts)).unread;
    expect(await markClientActivityRead(a, [m.id, m.id])).toEqual({ marked: 1 });
    expect(await markClientActivityRead(a, [m.id])).toEqual({ marked: 0 });
    expect((await listClientInbox(a, opts)).unread).toBe(before - 1);
    expect((await listClientInbox(second, opts)).unread).toBe(before);
    expect((await listClientInbox(a, { ...opts, unreadOnly: true })).items.map(i => i.id)).not.toContain(m.id);
    await getPrisma().event.update({ where: { id: e.eventId }, data: { status: "CANCELLED" } });
    expect((await listClientThread(c, thread)).canSend).toBe(false);
    await expect(sendClientMessage(c, { requestId, text: "Closed" })).rejects.toThrow("closed");
  }, 20000);
  it("keeps V6 working without the communication flag", async () => {
    vi.stubEnv("UTSAV_ENABLE_CLIENT_COMMUNICATION", "false");
    const { id } = await submit();
    expect(await getPrisma().clientActivity.count({ where: { requestId: id } })).toBe(0);
    await expect(listClientInbox(a, opts)).rejects.toThrow("not enabled");
    vi.stubEnv("UTSAV_ENABLE_CLIENT_COMMUNICATION", "true");
  });
});
