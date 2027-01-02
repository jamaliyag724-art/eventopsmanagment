import { describe, it, expect } from "vitest";
import { deliveryCounts, serviceTrackingEnabled, serviceUpdateSchema } from "@/lib/client-services";
const input = {
  requestId: "req",
  serviceId: "service",
  version: 0,
  status: "SOURCING",
  targetDate: "",
  customerUpdate: "",
  eventVendorId: "",
};
describe("service tracking validation", () => {
  it("requires both feature flags", () => {
    expect(serviceTrackingEnabled(false, "true")).toBe(false);
    expect(serviceTrackingEnabled(true, undefined)).toBe(false);
    expect(serviceTrackingEnabled(true, "true")).toBe(true);
  });
  it("strips untrusted org / customer scope", () => {
    const parsed = serviceUpdateSchema.parse({
      ...input,
      organizationId: "other",
      customerId: "other",
    });
    expect(parsed).not.toHaveProperty("organizationId");
    expect(parsed).not.toHaveProperty("customerId");
  });
  it.each(["CONFIRMED", "IN_PROGRESS", "COMPLETED", "BLOCKED", "NOT_IN_SCOPE"])(
    "requires an update when %s",
    (status) => {
      expect(serviceUpdateSchema.safeParse({ ...input, status }).success).toBe(false);
      expect(
        serviceUpdateSchema.safeParse({
          ...input,
          status,
          customerUpdate: "Agency verified this step.",
        }).success,
      ).toBe(true);
    },
  );
  it.each([
    { version: -1 },
    { version: 0.5 },
    { status: "PAID" },
    { targetDate: "2027-02-30" },
    { customerUpdate: "x".repeat(601) },
  ])("rejects invalid data %j", (patch) =>
    expect(serviceUpdateSchema.safeParse({ ...input, ...patch }).success).toBe(false),
  );
  it("prevents a vendor from being linked to an excluded service", () => {
    expect(
      serviceUpdateSchema.safeParse({
        ...input,
        status: "NOT_IN_SCOPE",
        customerUpdate: "Not included in the approved scope",
        eventVendorId: "vendor",
      }).success,
    ).toBe(false);
  });
  it("counts only completed services as delivered", () => {
    expect(
      deliveryCounts([
        { status: "COMPLETED" },
        { status: "CONFIRMED" },
        { status: "BLOCKED" },
        { status: "SOURCING" },
        { status: "NOT_IN_SCOPE" },
      ]),
    ).toEqual({ total: 4, excluded: 1, completed: 1, blocked: 1 });
  });
});
