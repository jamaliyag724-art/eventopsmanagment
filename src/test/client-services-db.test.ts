import { afterAll, beforeAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { requestSchema, quoteSchema, decisionSchema } from "@/lib/client-workflow";
import {
  convertRequest,
  submitRequest,
  setIntake,
  reviewRequest,
  sendQuote,
  respondToQuote,
} from "@/lib/client-workflow.server";
import {
  agencyServicePlan,
  customerServicePlan,
  initializeServicePlan,
  updateServicePlan,
} from "@/lib/client-services.server";
import { serviceUpdateSchema } from "@/lib/client-services";

// Tests are opt-in and run ONLY on an isolated localhost PostgreSQL database.
const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const suffix = randomUUID();
const operator = "svc-operator-" + suffix,
  customer = "svc-customer-" + suffix,
  other = "svc-stranger-" + suffix;
const a = { organizationId: "svc-a-" + suffix, userId: operator };
const b = { organizationId: "svc-b-" + suffix, userId: operator };
const slug = "svc-" + suffix;
describe.skipIf(!local)("real service delivery workflow", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    vi.stubEnv("UTSAV_ENABLE_SERVICE_TRACKING", "true");
    const db = getPrisma();
    await db.user.createMany({
      data: [operator, customer, other].map((id) => ({
        id,
        name: id,
        email: id + "@example.test",
      })),
    });
    await db.organization.createMany({
      data: [
        { id: a.organizationId, name: "Service agency A", slug },
        { id: b.organizationId, name: "Service agency B", slug: "other-" + slug },
      ],
    });
    await setIntake(a, true);
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({
      where: { organizationId: { in: [a.organizationId, b.organizationId] } },
    });
    await db.organization.deleteMany({
      where: { id: { in: [a.organizationId, b.organizationId] } },
    });
    await db.user.deleteMany({ where: { id: { in: [operator, customer, other] } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  async function approved() {
    const r = await submitRequest(
      customer,
      requestSchema.parse({
        agency: slug,
        title: "Service test wedding",
        eventType: "Wedding",
        startAt: new Date(Date.now() + 20 * 86400000).toISOString(),
        endAt: new Date(Date.now() + 21 * 86400000).toISOString(),
        city: "Ahmedabad",
        guestCount: 100,
        budgetPaise: 10000000,
        services: ["Catering", "Photography & videography"],
      }),
    );
    await expect(initializeServicePlan(a, r.id)).rejects.toThrow("Converted request");
    await reviewRequest(a, { requestId: r.id, action: "review", note: "" });
    const p = await sendQuote(
      a,
      quoteSchema.parse({
        requestId: r.id,
        lines: [{ label: "Services", amountPaise: 9000000 }],
        notes: "Test scope",
        validUntil: new Date(Date.now() + 86400000).toISOString(),
      }),
    );
    await respondToQuote(
      customer,
      decisionSchema.parse({ requestId: r.id, proposalId: p.id, decision: "approve" }),
    );
    return r.id;
  }
  it("creates service plan exactly once, publishes safe updates, and rejects wrong tenant/event/versions", async () => {
    const requestId = await approved();
    const [event, repeated] = await Promise.all([
      convertRequest(a, requestId),
      convertRequest(a, requestId),
    ]);
    expect(event.eventId).toBe(repeated.eventId);
    expect(await initializeServicePlan(a, requestId)).toEqual({ count: 0 });
    const agency = await agencyServicePlan(a, requestId);
    expect(agency.items.map((i) => i.service)).toEqual(["Catering", "Photography & videography"]);
    expect(agency.items.every((i) => i.status === "PENDING")).toBe(true);
    await expect(agencyServicePlan(b, requestId)).rejects.toThrow("not found");
    await expect(customerServicePlan(other, requestId)).rejects.toThrow("not found");
    const db = getPrisma();
    const vendor = await db.vendor.create({
      data: {
        organizationId: a.organizationId,
        name: "Test caterer",
        category: "Food",
        phone: "9999999999",
        notes: "Private internal cost",
      },
    });
    const linked = await db.eventVendor.create({
      data: {
        organizationId: a.organizationId,
        eventId: event.eventId,
        vendorId: vendor.id,
        status: "PROPOSED",
        quoteAmount: 1234,
      },
    });
    const another = await db.event.create({
      data: {
        organizationId: a.organizationId,
        createdById: operator,
        name: "Unrelated",
        eventType: "Wedding",
        startAt: new Date(),
      },
    });
    const wrongLink = await db.eventVendor.create({
      data: {
        organizationId: a.organizationId,
        eventId: another.id,
        vendorId: vendor.id,
        status: "CONFIRMED",
      },
    });
    const crossEvent = await db.event.create({
      data: {
        organizationId: b.organizationId,
        createdById: operator,
        name: "Other agency",
        eventType: "Wedding",
        startAt: new Date(),
      },
    });
    const crossVendor = await db.vendor.create({
      data: { organizationId: b.organizationId, name: "Other vendor", category: "Food" },
    });
    const crossLink = await db.eventVendor.create({
      data: {
        organizationId: b.organizationId,
        eventId: crossEvent.id,
        vendorId: crossVendor.id,
        status: "CONFIRMED",
      },
    });
    const item = agency.items[0];
    if (!item) throw new Error("Expected a seeded service.");
    const input = serviceUpdateSchema.parse({
      requestId,
      serviceId: item.id,
      version: item.version,
      status: "CONFIRMED",
      targetDate: "2090-01-05",
      customerUpdate: "Menu and venue setup confirmed.",
      eventVendorId: linked.id,
    });
    await expect(updateServicePlan(b, input)).rejects.toThrow("not found");
    await expect(updateServicePlan(a, { ...input, eventVendorId: wrongLink.id })).rejects.toThrow(
      "vendor engagement",
    );
    await expect(updateServicePlan(a, { ...input, eventVendorId: crossLink.id })).rejects.toThrow(
      "vendor engagement",
    );
    await expect(updateServicePlan(a, input)).rejects.toThrow("Confirm the vendor engagement");
    await db.eventVendor.update({ where: { id: linked.id }, data: { status: "CONFIRMED" } });
    await updateServicePlan(a, input);
    await expect(updateServicePlan(a, input)).rejects.toThrow("changed");
    const publicPlan = await customerServicePlan(customer, requestId);
    expect(publicPlan.items[0]).toMatchObject({
      status: "CONFIRMED",
      customerUpdate: input.customerUpdate,
    });
    expect(publicPlan.items[0]?.targetDate?.toISOString()).toBe("2090-01-05T00:00:00.000Z");
    expect(publicPlan.items[0]).not.toHaveProperty("eventVendorId");
    expect(publicPlan.items[0]).not.toHaveProperty("version");
    expect(JSON.stringify(publicPlan)).not.toContain("Private internal cost");
    expect(JSON.stringify(publicPlan)).not.toContain("Test caterer");
    expect((await agencyServicePlan(a, requestId)).engagements.map((x) => x.id)).toEqual([
      linked.id,
    ]);
    await db.eventVendor.delete({ where: { id: linked.id } });
    expect((await agencyServicePlan(a, requestId)).items[0]?.eventVendorId).toBeNull();
    await db.event.update({ where: { id: event.eventId }, data: { status: "CANCELLED" } });
    await expect(updateServicePlan(a, { ...input, version: 1, eventVendorId: "" })).rejects.toThrow(
      "cancelled",
    );
    expect((await customerServicePlan(customer, requestId)).eventStatus).toBe("CANCELLED");
  }, 20000);
  it("allows old V6 events to initialize safely and keeps existing flow active when flag is off", async () => {
    const requestId = await approved();
    vi.stubEnv("UTSAV_ENABLE_SERVICE_TRACKING", "false");
    await convertRequest(a, requestId);
    await expect(customerServicePlan(customer, requestId)).rejects.toThrow("not enabled");
    vi.stubEnv("UTSAV_ENABLE_SERVICE_TRACKING", "true");
    expect((await customerServicePlan(customer, requestId)).items).toHaveLength(0);
    await Promise.all([initializeServicePlan(a, requestId), initializeServicePlan(a, requestId)]);
    expect((await customerServicePlan(customer, requestId)).items).toHaveLength(2);
  }, 20000);
});
