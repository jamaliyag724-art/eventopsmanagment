import { afterAll, beforeAll, describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
import { getPrisma } from "@/lib/db";
import { requestSchema, quoteSchema, decisionSchema } from "@/lib/client-workflow";
import {
  agencyList,
  customerList,
  setIntake,
  submitRequest,
  reviewRequest,
  sendQuote,
  respondToQuote,
  convertRequest,
} from "@/lib/client-workflow.server";

// Intentionally opt-in; only a disposable local PostgreSQL instance is allowed.
const url = process.env["UTSAV_TEST_DB_URL"];
const local = url && ["localhost", "127.0.0.1"].includes(new URL(url).hostname);
const suffix = randomUUID();
const a = { organizationId: "test-agency-a-" + suffix, userId: "test-operator-" + suffix };
const b = { organizationId: "test-agency-b-" + suffix, userId: a.userId };
const customer = "test-customer-" + suffix,
  stranger = "test-stranger-" + suffix;
const slug = "agency-a-" + suffix;
const eventStart = new Date(Date.now() + 14 * 86400000).toISOString(),
  eventEnd = new Date(Date.now() + 15 * 86400000).toISOString();
const brief = requestSchema.parse({
  agency: slug,
  title: "Test wedding",
  eventType: "Wedding",
  startAt: eventStart,
  endAt: eventEnd,
  city: "Ahmedabad",
  guestCount: 150,
  budgetPaise: 20000000,
  services: ["Catering", "Photography & videography"],
  phone: "9999999999",
});
describe.skipIf(!local)("managed event workflow against real PostgreSQL", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("UTSAV_ENABLE_CLIENT_WORKFLOW", "true");
    const db = getPrisma();
    await db.user.createMany({
      data: [a.userId, customer, stranger].map((id) => ({
        id,
        name: id,
        email: id + "@example.test",
      })),
    });
    await db.organization.createMany({
      data: [
        { id: a.organizationId, slug, name: "Agency A" },
        { id: b.organizationId, slug: "agency-b-" + suffix, name: "Agency B" },
      ],
    });
  });
  afterAll(async () => {
    const db = getPrisma();
    await db.clientRequest.deleteMany({
      where: { organizationId: { in: [a.organizationId, b.organizationId] } },
    });
    await db.organization.deleteMany({
      where: { id: { in: [a.organizationId, b.organizationId] } },
    });
    await db.user.deleteMany({ where: { id: { in: [a.userId, customer, stranger] } } });
    await db.$disconnect();
    vi.unstubAllEnvs();
  });
  it("runs intake, revision, approval and exactly-once conversion with isolation", async () => {
    await expect(submitRequest(customer, brief)).rejects.toThrow("not accepting");
    await setIntake(a, true);
    const r = await submitRequest(customer, brief);
    expect((await customerList(customer, 0, slug)).items.map((x) => x.id)).toEqual([r.id]);
    expect((await customerList(stranger, 0, slug)).items).toEqual([]);
    expect((await agencyList(b, 0)).items).toEqual([]);
    expect((await agencyList(a, 0, "ahmedabad", "SUBMITTED")).items.map((x) => x.id)).toEqual([
      r.id,
    ]);
    expect((await agencyList(a, 0, "test wedding", "APPROVED")).count).toBe(0);
    expect((await agencyList(b, 0, "test wedding", "SUBMITTED")).count).toBe(0);
    expect((await agencyList(a, 0, "missing", "ALL")).count).toBe(0);
    expect((await agencyList(a, 0, "", "ALL", r.id)).items.map((x) => x.id)).toEqual([r.id]);
    expect((await agencyList(b, 0, "", "ALL", r.id)).count).toBe(0);
    expect(await getPrisma().member.count({ where: { userId: customer } })).toBe(0);
    await expect(reviewRequest(b, { requestId: r.id, action: "review", note: "" })).rejects.toThrow(
      "not found",
    );
    await expect(convertRequest(a, r.id)).rejects.toThrow("approval");
    const proposal = quoteSchema.parse({
      requestId: r.id,
      lines: [
        { label: "Catering", amountPaise: 18000000 },
        { label: "Photography", amountPaise: 4000000 },
      ],
      notes: "Includes taxes and agency fees.",
      validUntil: new Date(Date.now() + 86400000).toISOString(),
    });
    await expect(sendQuote(a, proposal)).rejects.toThrow("Review");
    await reviewRequest(a, { requestId: r.id, action: "review", note: "" });
    const p1 = await sendQuote(a, proposal);
    const decide = (id: string, decision: "approve" | "revise", acceptOverBudget = false) =>
      decisionSchema.parse({
        requestId: r.id,
        proposalId: id,
        decision,
        note: decision === "revise" ? "Reduce catering cost" : "",
        acceptOverBudget,
      });
    await expect(respondToQuote(stranger, decide(p1.id, "approve", true))).rejects.toThrow(
      "no longer available",
    );
    await expect(respondToQuote(customer, decide(p1.id, "approve"))).rejects.toThrow(
      "above-budget",
    );
    await respondToQuote(customer, decide(p1.id, "revise"));
    const p2 = await sendQuote(a, {
      ...proposal,
      lines: [
        { label: "Catering", amountPaise: 15000000 },
        { label: "Photography", amountPaise: 4000000 },
      ],
    });
    expect(p2.version).toBe(2);
    await expect(respondToQuote(customer, decide(p1.id, "approve", true))).rejects.toThrow(
      "no longer available",
    );
    await respondToQuote(customer, decide(p2.id, "approve"));
    await expect(sendQuote(a, proposal)).rejects.toThrow("Review");
    const [converted, repeat] = await Promise.all([
      convertRequest(a, r.id),
      convertRequest(a, r.id),
    ]);
    expect(converted.eventId).toBe(repeat.eventId);
    const event = await getPrisma().event.findUniqueOrThrow({ where: { id: converted.eventId } });
    expect(event.organizationId).toBe(a.organizationId);
    expect(event.budget?.toString()).toBe("190000");
    expect(await getPrisma().event.count({ where: { organizationId: a.organizationId } })).toBe(1);
    const my = (await customerList(customer, 0, slug)).items[0];
    expect(my?.status).toBe("CONVERTED");
    expect(my?.event?.id).toBe(event.id);
    expect(my?.event).not.toHaveProperty("budget");
    expect(my?.proposals.map((p) => p.status)).toEqual(["APPROVED", "REVISION_REQUESTED"]);
    expect(
      await getPrisma().auditLog.count({
        where: { organizationId: a.organizationId, entityId: r.id },
      }),
    ).toBe(7);
    await setIntake(a, false);
    await expect(submitRequest(customer, brief)).rejects.toThrow("not accepting");
    expect((await customerList(customer, 0, slug)).items).toHaveLength(1);
  }, 20000);
  it("expires pending proposals and prevents cross-workspace event references", async () => {
    await setIntake(a, true);
    const r = await submitRequest(stranger, brief);
    await reviewRequest(a, { requestId: r.id, action: "review", note: "" });
    const p = await sendQuote(
      a,
      quoteSchema.parse({
        requestId: r.id,
        lines: [{ label: "Decor", amountPaise: 1000 }],
        notes: "Includes all fees",
        validUntil: new Date(Date.now() + 86400000).toISOString(),
      }),
    );
    await getPrisma().clientProposal.update({
      where: { id: p.id },
      data: { validUntil: new Date(Date.now() - 1000) },
    });
    await expect(
      respondToQuote(
        stranger,
        decisionSchema.parse({ requestId: r.id, proposalId: p.id, decision: "approve" }),
      ),
    ).rejects.toThrow("expired");
    const replacement = await sendQuote(
      a,
      quoteSchema.parse({
        requestId: r.id,
        lines: [{ label: "Decor", amountPaise: 1200 }],
        notes: "Revised quote",
        validUntil: new Date(Date.now() + 86400000).toISOString(),
      }),
    );
    expect(replacement.version).toBe(2);
    expect((await customerList(stranger, 0, slug)).items[0]?.proposals[1]?.status).toBe(
      "SUPERSEDED",
    );
    const other = await getPrisma().event.create({
      data: {
        organizationId: b.organizationId,
        createdById: a.userId,
        name: "Other",
        eventType: "Wedding",
        startAt: new Date(eventStart),
      },
    });
    await expect(
      getPrisma().clientRequest.update({ where: { id: r.id }, data: { eventId: other.id } }),
    ).rejects.toThrow();
  }, 20000);
});
