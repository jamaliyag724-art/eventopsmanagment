import { describe, expect, it } from "vitest";
import { activityLabel, clientCommunicationEnabled, inboxSchema, markReadSchema, messageSchema, otherSide, threadSchema } from "@/lib/client-communication";

describe("client communication validation", () => {
  it("requires both feature flags", () => {
    expect(clientCommunicationEnabled(true, "true")).toBe(true);
    expect(clientCommunicationEnabled(false, "true")).toBe(false);
    expect(clientCommunicationEnabled(true, undefined)).toBe(false);
  });
  it("trims messages and never accepts actor/tenant overrides", () => {
    expect(messageSchema.parse({ requestId: "request", text: "  Hello  ", organizationId: "other", userId: "other", recipient: "AGENCY" })).toEqual({ requestId: "request", text: "Hello" });
    expect(messageSchema.safeParse({ requestId: "request", text: "  " }).success).toBe(false);
    expect(messageSchema.safeParse({ requestId: "request", text: "a".repeat(2001) }).success).toBe(false);
  });
  it("bounds all pagination and receipt inputs", () => {
    expect(inboxSchema.parse({})).toEqual({ page: 0, unreadOnly: false });
    expect(threadSchema.safeParse({ requestId: "r", page: -1 }).success).toBe(false);
    expect(inboxSchema.safeParse({ page: 1001 }).success).toBe(false);
    expect(markReadSchema.safeParse({ activityIds: [] }).success).toBe(false);
    expect(markReadSchema.safeParse({ activityIds: Array(26).fill("id") }).success).toBe(false);
  });
  it("routes alerts to the opposite side and labels them", () => {
    expect(otherSide("CUSTOMER")).toBe("AGENCY");
    expect(otherSide("AGENCY")).toBe("CUSTOMER");
    expect(activityLabel("SERVICE_UPDATED")).toBe("Service progress updated");
  });
});
