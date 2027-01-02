import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db";
import {
  createSchedule,
  readPaymentPlan,
  readDemoCheckout,
  simulatePayment,
  recordVerifiedPayment,
} from "@/lib/client-payments.server";
import { paymentScheduleSchema, verifiedPaymentSchema } from "@/lib/client-payments";
import { requireTenantContext, requireOrganizationRole, ADMIN_ROLES } from "@/lib/tenant-context";

const auth = vi.hoisted(() => ({ current: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeaders: () => new Headers() }));
vi.mock("@/lib/auth", () => ({ getAuth: () => ({ api: { getSession: auth.current } }) }));
const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const suffix = randomUUID(),
  org = "payment-" + suffix,
  otherOrg = "other-" + suffix;
const a = { side: "AGENCY" as const, userId: "admin-" + suffix, organizationId: org };
const c = { side: "CUSTOMER" as const, userId: "customer-" + suffix };
const stranger = { side: "CUSTOMER" as const, userId: "stranger-" + suffix };
const ids = [a.userId, c.userId, stranger.userId];
let requestId: string, eventId: string, otherRequestId: string;
describe.skipIf(!local)("Event payment schedule on real PostgreSQL", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", org);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    vi.stubEnv("UTSAV_ENABLE_EVENT_PAYMENT_DEMO", "true");
    vi.stubEnv("UTSAV_ENABLE_MANUAL_EVENT_PAYMENTS", "false");
    const db = getPrisma();
    await db.user.createMany({
      data: ids.map((id) => ({ id, name: id, email: id + "@example.test" })),
    });
    await db.organization.createMany({
      data: [
        { id: org, slug: org, name: "Test agency" },
        { id: otherOrg, slug: otherOrg, name: "Other agency" },
      ],
    });
    await db.member.createMany({
      data: [
        {
          id: randomUUID(),
          organizationId: org,
          userId: a.userId,
          role: "admin",
          managedAccess: true,
        },
        {
          id: randomUUID(),
          organizationId: org,
          userId: c.userId,
          role: "owner",
          managedAccess: false,
        },
      ],
    });
    async function fixture(organizationId: string, customerId: string) {
      const date = new Date("2027-01-20T10:00:00Z");
      const e = await db.event.create({
        data: {
          organizationId,
          createdById: a.userId,
          name: "Test event",
          eventType: "Wedding",
          startAt: date,
        },
      });
      const r = await db.clientRequest.create({
        data: {
          organizationId,
          customerId,
          eventId: e.id,
          title: "Test event",
          eventType: "Wedding",
          startAt: date,
          endAt: new Date("2027-01-21T10:00:00Z"),
          city: "Ahmedabad",
          guestCount: 50,
          budgetPaise: 40000000,
          services: ["Catering"],
          status: "CONVERTED",
        },
      });
      await db.clientProposal.create({
        data: {
          organizationId,
          requestId: r.id,
          version: 1,
          lines: [{ label: "Catering", amountPaise: 40000000 }],
          totalPaise: 40000000,
          validUntil: date,
          status: "APPROVED",
        },
      });
      return { r, e };
    }
    const own = await fixture(org, c.userId),
      other = await fixture(otherOrg, stranger.userId);
    requestId = own.r.id;
    eventId = own.e.id;
    otherRequestId = other.r.id;
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({ where: { organizationId: { in: [org, otherOrg] } } });
    await db.organization.deleteMany({ where: { id: { in: [org, otherOrg] } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  it("locks the approved amount, checks scope, and separates idempotent simulation from manual verification", async () => {
    const schedule = paymentScheduleSchema.parse({
      requestId,
      installments: [
        { label: "Advance", amountPaise: 12000000, dueDate: "2027-01-03" },
        { label: "Pre-event", amountPaise: 20000000, dueDate: "2027-01-15" },
        { label: "Final", amountPaise: 8000000, dueDate: "2027-01-21" },
      ],
    });
    await expect(readPaymentPlan(stranger, requestId)).rejects.toThrow("not available");
    await expect(readPaymentPlan(a, otherRequestId)).rejects.toThrow("not available");
    await expect(
      createSchedule(a, { ...schedule, installments: schedule.installments.slice(0, 1) }),
    ).rejects.toThrow("equal");
    const plan = await createSchedule(a, schedule);
    expect(plan.totals).toEqual({ scheduled: 40000000, simulated: 0, verified: 0 });
    await expect(createSchedule(a, schedule)).rejects.toThrow("already exists");
    const target = { requestId, installmentId: plan.rows[0]!.id };
    await expect(readDemoCheckout(stranger, target)).rejects.toThrow("not available");
    await expect(simulatePayment(c, { ...target, requestId: otherRequestId })).rejects.toThrow(
      "not available",
    );
    await expect(simulatePayment(c, { ...target, installmentId: "wrong" })).rejects.toThrow(
      "not available",
    );
    const [first, repeat] = await Promise.all([
      simulatePayment(c, target),
      simulatePayment(c, target),
    ]);
    expect(first.item.demoPaidAt).toEqual(repeat.item.demoPaidAt);
    let customer = await readPaymentPlan(c, requestId);
    expect(customer.totals).toEqual({ scheduled: 40000000, simulated: 12000000, verified: 0 });
    expect(customer.rows[0]?.verifiedPaidAt).toBeNull();
    expect(
      await getPrisma().auditLog.count({
        where: { entityId: target.installmentId, action: "client.payment.demo.simulated" },
      }),
    ).toBe(1);
    expect((await getPrisma().event.findUniqueOrThrow({ where: { id: eventId } })).status).toBe(
      "PLANNING",
    );
    const verify = verifiedPaymentSchema.parse({
      ...target,
      method: "UPI",
      reference: "test-ref-" + suffix,
      acknowledgeVerified: true,
    });
    await expect(recordVerifiedPayment(a, verify)).rejects.toThrow("not enabled");
    vi.stubEnv("UTSAV_ENABLE_MANUAL_EVENT_PAYMENTS", "true");
    auth.current.mockResolvedValue({
      user: { id: c.userId },
      session: { activeOrganizationId: org },
    });
    await expect(requireTenantContext()).rejects.toThrow("staff approval");
    auth.current.mockResolvedValue({
      user: { id: a.userId },
      session: { activeOrganizationId: org },
    });
    requireOrganizationRole(await requireTenantContext(), ADMIN_ROLES);
    await recordVerifiedPayment(a, verify);
    await expect(recordVerifiedPayment(a, verify)).rejects.toThrow("already");
    await expect(
      recordVerifiedPayment(a, { ...verify, installmentId: plan.rows[1]!.id }),
    ).rejects.toThrow("already been used");
    customer = await readPaymentPlan(c, requestId);
    expect(customer.totals).toEqual({
      scheduled: 40000000,
      simulated: 12000000,
      verified: 12000000,
    });
    await getPrisma().event.update({ where: { id: eventId }, data: { status: "CANCELLED" } });
    await expect(
      simulatePayment(c, { requestId, installmentId: plan.rows[1]!.id }),
    ).rejects.toThrow("unavailable");
    expect((await readPaymentPlan(c, requestId)).cancelled).toBe(true);
    vi.stubEnv("UTSAV_ENABLE_EVENT_PAYMENT_DEMO", "false");
    await expect(readDemoCheckout(c, target)).rejects.toThrow("not enabled");
  }, 20000);
});
