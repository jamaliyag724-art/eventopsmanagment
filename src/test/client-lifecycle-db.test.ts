import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db";
import {
  advanceLifecycle,
  readLifecycle,
  guardLinkedEventEdit,
} from "@/lib/client-lifecycle.server";
import { lifecycleActionSchema, readiness } from "@/lib/client-lifecycle";
import { readPublications } from "@/lib/client-publications.server";
import { createSchedule, simulatePayment } from "@/lib/client-payments.server";
import { updateServicePlan } from "@/lib/client-services.server";
import { journey } from "@/lib/client-journey";

const id = randomUUID();
const org = "delivery-" + id,
  otherOrg = "other-" + id;
const admin = { organizationId: org, userId: "operator-" + id, role: "admin" };
const manager = { ...admin, role: "manager" };
const customer = { side: "CUSTOMER" as const, userId: "customer-" + id };
const stranger = { side: "CUSTOMER" as const, userId: "stranger-" + id };
const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const advance = (requestId: string, expectedStatus: string, action: string) =>
  lifecycleActionSchema.parse({
    requestId,
    expectedStatus,
    action,
    update: "Actual event delivery has been reviewed.",
    acknowledged: true,
  });

it("readiness rejects missing, pending and stale vendor confirmations; excludes out-of-scope services", () => {
  expect(readiness(["Catering"], [], "confirm")).not.toEqual([]);
  expect(
    readiness(
      ["Catering"],
      [{ service: "Catering", status: "CONFIRMED", linkedVendorValid: false }],
      "confirm",
    ),
  ).toHaveLength(1);
  expect(
    readiness(
      ["Catering"],
      [{ service: "Catering", status: "CONFIRMED", linkedVendorValid: true }],
      "complete",
    ),
  ).toHaveLength(1);
  expect(
    readiness(
      ["Catering", "DJ"],
      [
        { service: "Catering", status: "COMPLETED", linkedVendorValid: true },
        { service: "DJ", status: "NOT_IN_SCOPE", linkedVendorValid: false },
      ],
      "complete",
    ),
  ).toEqual([]);
  expect(journey({ status: "CONVERTED", event: { status: "IN_PROGRESS" } }).step).toBe(6);
  expect(journey({ status: "CONVERTED", event: { status: "COMPLETED" } }).step).toBe(7);
  expect(() =>
    lifecycleActionSchema.parse({ ...advance("r", "PLANNING", "confirm"), acknowledged: false }),
  ).toThrow();
});

describe.skipIf(!local)("managed event lifecycle with PostgreSQL", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("UTSAV_MANAGED_AGENCY_SLUG", org);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    vi.stubEnv("UTSAV_ENABLE_SERVICE_TRACKING", "true");
    vi.stubEnv("UTSAV_ENABLE_CLIENT_COMMUNICATION", "true");
    vi.stubEnv("UTSAV_ENABLE_EVENT_PAYMENT_DEMO", "true");
    vi.stubEnv("UTSAV_ENABLE_MANUAL_EVENT_PAYMENTS", "false");
    const db = getPrisma();
    await db.user.createMany({
      data: [admin.userId, customer.userId, stranger.userId].map((id) => ({
        id,
        name: id,
        email: id + "@example.test",
      })),
    });
    await db.organization.createMany({
      data: [org, otherOrg].map((id) => ({ id, slug: id, name: id })),
    });
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({ where: { organizationId: { in: [org, otherOrg] } } });
    await db.organization.deleteMany({ where: { id: { in: [org, otherOrg] } } });
    await db.user.deleteMany({
      where: { id: { in: [admin.userId, customer.userId, stranger.userId] } },
    });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  async function fixture(future = false) {
    const db = getPrisma(),
      startAt = new Date(Date.now() + (future ? 86400000 : -86400000));
    const endAt = new Date(startAt.getTime() + 3600000);
    const event = await db.event.create({
      data: {
        organizationId: org,
        createdById: admin.userId,
        name: "Delivery conference",
        eventType: "Conference",
        startAt,
        endAt,
        city: "Ahmedabad",
      },
    });
    const request = await db.clientRequest.create({
      data: {
        organizationId: org,
        customerId: customer.userId,
        eventId: event.id,
        title: event.name,
        eventType: event.eventType,
        startAt,
        endAt,
        city: "Ahmedabad",
        guestCount: 100,
        budgetPaise: 40000000,
        services: ["Catering"],
        status: "CONVERTED",
      },
    });
    await db.clientProposal.create({
      data: {
        organizationId: org,
        requestId: request.id,
        version: 1,
        lines: [{ label: "Catering", amountPaise: 40000000 }],
        totalPaise: 40000000,
        validUntil: startAt,
        status: "APPROVED",
      },
    });
    const service = await db.clientService.create({
      data: { organizationId: org, requestId: request.id, service: "Catering" },
    });
    return { event, request, service };
  }
  it("enforces sequence, service readiness and tenant boundaries; publishes exactly one handover without counting practice checkout", async () => {
    const db = getPrisma(),
      { event, request, service } = await fixture();
    const rid = request.id;
    await expect(readLifecycle({ ...admin, organizationId: otherOrg }, rid)).rejects.toThrow(
      "not found",
    );
    await expect(readLifecycle({ ...admin, role: "member" }, rid)).rejects.toThrow("permission");
    await expect(advanceLifecycle(manager, advance(rid, "PLANNING", "complete"))).rejects.toThrow(
      "order",
    );
    await expect(advanceLifecycle(manager, advance(rid, "PLANNING", "confirm"))).rejects.toThrow(
      "not confirmed",
    );
    await expect(
      db.$transaction((tx) => guardLinkedEventEdit(tx, org, event.id, "COMPLETED")),
    ).rejects.toThrow("Event delivery");
    await expect(db.$transaction((tx) => guardLinkedEventEdit(tx, org, event.id))).rejects.toThrow(
      "Event delivery",
    );
    await db.clientService.update({ where: { id: service.id }, data: { status: "CONFIRMED" } });
    const schedule = await createSchedule(
      { side: "AGENCY", ...admin },
      {
        requestId: rid,
        installments: [{ label: "Booking", amountPaise: 40000000, dueDate: "2027-01-30" }],
      },
    );
    await simulatePayment(customer, { requestId: rid, installmentId: schedule.rows[0]!.id });
    expect((await readLifecycle(admin, rid)).verifiedPaise).toBe(0);
    await advanceLifecycle(manager, advance(rid, "PLANNING", "confirm"));
    await expect(advanceLifecycle(manager, advance(rid, "PLANNING", "confirm"))).rejects.toThrow(
      "status changed",
    );
    await advanceLifecycle(manager, advance(rid, "CONFIRMED", "start"));
    await expect(
      advanceLifecycle(manager, advance(rid, "IN_PROGRESS", "complete")),
    ).rejects.toThrow("not completed");
    await db.clientService.update({ where: { id: service.id }, data: { status: "COMPLETED" } });
    const finished = await Promise.allSettled([
      advanceLifecycle(manager, advance(rid, "IN_PROGRESS", "complete")),
      advanceLifecycle(manager, advance(rid, "IN_PROGRESS", "complete")),
    ]);
    expect(finished.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe(
      "COMPLETED",
    );
    const publications = await readPublications(customer, rid);
    const reports = publications.items.filter((i) => i.title === "Event handover report");
    expect(reports).toHaveLength(1);
    expect(reports[0]?.body).toContain("Catering — Completed");
    expect(reports[0]?.body).toContain("not a receipt");
    expect(publications.items).toHaveLength(3);
    await expect(readPublications(stranger, rid)).rejects.toThrow("not found");
    const activity = await db.clientActivity.count({
      where: { requestId: rid, kind: "REPORT_PUBLISHED" },
    });
    expect(activity).toBe(3);
    await expect(
      updateServicePlan(manager, {
        requestId: rid,
        serviceId: service.id,
        version: 0,
        status: "PENDING",
        targetDate: "",
        customerUpdate: "",
        eventVendorId: "",
      }),
    ).rejects.toThrow("completed");
    await expect(advanceLifecycle(admin, advance(rid, "COMPLETED", "cancel"))).rejects.toThrow(
      "closed",
    );
    expect((await readLifecycle(admin, rid)).verifiedPaise).toBe(0);
  });
  it("requires scheduled start and owner/admin cancellation; keeps receipts and reports", async () => {
    const db = getPrisma(),
      { event, request, service } = await fixture(true);
    await db.clientService.update({ where: { id: service.id }, data: { status: "CONFIRMED" } });
    await advanceLifecycle(manager, advance(request.id, "PLANNING", "confirm"));
    await expect(
      advanceLifecycle(manager, advance(request.id, "CONFIRMED", "start")),
    ).rejects.toThrow("scheduled event start");
    await expect(
      advanceLifecycle(manager, advance(request.id, "CONFIRMED", "cancel")),
    ).rejects.toThrow("administrator");
    await advanceLifecycle(admin, advance(request.id, "CONFIRMED", "cancel"));
    expect((await db.event.findUniqueOrThrow({ where: { id: event.id } })).status).toBe(
      "CANCELLED",
    );
    expect(
      (await readPublications(customer, request.id)).items.some(
        (i) =>
          (i.title === "Event cancelled" && i.body?.includes("no")) ||
          i.body?.includes("does not automatically issue a refund"),
      ),
    ).toBe(true);
    const state = await readLifecycle(admin, request.id);
    expect(state.next).toBeNull();
    expect(state.canCancel).toBe(false);
  });
});
