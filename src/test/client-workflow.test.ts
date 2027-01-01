import { describe, it, expect } from "vitest";
import {
  agencySlug,
  canDecline,
  canQuote,
  decisionSchema,
  indiaDate,
  parseRupees,
  quoteSchema,
  requestSchema,
  sumQuote,
} from "@/lib/client-workflow";
const base = {
  agency: "agency-a",
  title: "Family wedding",
  eventType: "Wedding",
  startAt: "2090-01-01T10:00:00+05:30",
  endAt: "2090-01-01T21:00:00+05:30",
  city: "Ahmedabad",
  guestCount: 200,
  budgetPaise: 50000000,
  services: ["Catering", "Photography & videography"],
  notes: "Vegetarian menu",
};
describe("client workflow validation", () => {
  it("converts Indian rupee text into exact integer paise", () => {
    expect(parseRupees("5,00,000.25")).toBe(50000025);
    expect(parseRupees("0.01")).toBe(1);
    expect(
      sumQuote([
        { label: "Food", amountPaise: 10 },
        { label: "Music", amountPaise: 20 },
      ]),
    ).toBe(30);
  });
  it.each(["-1", "0", "1e8", "NaN", "1.005", "10000001", "Infinity", ""])(
    "rejects invalid amount %s",
    (value) => expect(() => parseRupees(value)).toThrow(),
  );
  it("normalizes India time to UTC", () =>
    expect(indiaDate("2027-07-10T18:30")).toBe("2027-07-10T13:00:00.000Z"));
  it("validates request details and strips caller-supplied scope", () => {
    const result = requestSchema.parse({
      ...base,
      organizationId: "other-org",
      customerId: "someone-else",
      status: "APPROVED",
    });
    expect(result).not.toHaveProperty("organizationId");
    expect(result).not.toHaveProperty("customerId");
    expect(result).not.toHaveProperty("status");
  });
  it.each([
    { guestCount: 0 },
    { budgetPaise: 0 },
    { budgetPaise: 1.5 },
    { city: "" },
    { services: [] },
    { services: ["Catering", "Catering"] },
    { endAt: base.startAt },
    { eventType: "Fake" },
  ])("rejects invalid request detail %j", (bad) =>
    expect(requestSchema.safeParse({ ...base, ...bad }).success).toBe(false),
  );
  it("bounds aggregate proposal amount and requires terms", () => {
    const quote = {
      requestId: "r1",
      validUntil: "2090-01-01T00:00:00Z",
      notes: "All taxes included",
      lines: [
        { label: "Venue", amountPaise: 600000000 },
        { label: "Catering", amountPaise: 600000000 },
      ],
    };
    expect(quoteSchema.safeParse(quote).success).toBe(false);
    expect(
      quoteSchema.safeParse({ ...quote, lines: [{ label: "Venue", amountPaise: 1000 }], notes: "" })
        .success,
    ).toBe(false);
    expect(
      quoteSchema.safeParse({ ...quote, lines: [{ label: "Venue", amountPaise: 1000 }] }).success,
    ).toBe(true);
  });
  it("requires revision feedback and rejects non-agency slugs", () => {
    expect(
      decisionSchema.safeParse({ requestId: "r", proposalId: "p", decision: "revise", note: "" })
        .success,
    ).toBe(false);
    expect(agencySlug.safeParse("https://example.com").success).toBe(false);
  });
  it("disallows quoting or declining approved/converted requests", () => {
    for (const state of ["APPROVED", "CONVERTED", "DECLINED"]) {
      expect(canQuote(state)).toBe(false);
      expect(canDecline(state)).toBe(false);
    }
    expect(canQuote("SUBMITTED")).toBe(false);
    expect(canQuote("IN_REVIEW")).toBe(true);
  });
});
