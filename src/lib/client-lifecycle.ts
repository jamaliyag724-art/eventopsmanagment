import { z } from "zod";

export const lifecycleActionSchema = z
  .object({
    requestId: z.string().trim().min(1).max(128),
    expectedStatus: z.enum([
      "DRAFT",
      "PLANNING",
      "CONFIRMED",
      "IN_PROGRESS",
      "COMPLETED",
      "CANCELLED",
    ]),
    action: z.enum(["confirm", "start", "complete", "cancel"]),
    update: z
      .string()
      .trim()
      .min(10, "Write a customer-facing update (at least 10 characters).")
      .max(1200),
    acknowledged: z.literal(true),
  })
  .strict();
export type LifecycleInput = z.infer<typeof lifecycleActionSchema>;
export type LifecycleAction = LifecycleInput["action"];
export const lifecycleTarget = {
  confirm: "CONFIRMED",
  start: "IN_PROGRESS",
  complete: "COMPLETED",
  cancel: "CANCELLED",
} as const;
export const lifecycleTitle = {
  confirm: "Event confirmed",
  start: "Event in progress",
  complete: "Event handover report",
  cancel: "Event cancelled",
} as const;
export function nextLifecycleAction(status: string): LifecycleAction | null {
  if (status === "PLANNING" || status === "DRAFT") return "confirm";
  if (status === "CONFIRMED") return "start";
  if (status === "IN_PROGRESS") return "complete";
  return null;
}
export function isClosedEvent(status: string) {
  return status === "CANCELLED" || status === "COMPLETED";
}
export type ReadinessService = { service: string; status: string; linkedVendorValid: boolean };
export function readiness(
  requested: string[],
  services: ReadinessService[],
  action: LifecycleAction,
) {
  if (action === "cancel") return [];
  const missing = requested.filter((s) => !services.some((item) => item.service === s));
  const scoped = services.filter((item) => item.status !== "NOT_IN_SCOPE");
  const blockers = missing.map((s) => s + ": service plan not initialized");
  if (!scoped.length) blockers.push("At least one service must be in the agreed scope.");
  for (const service of scoped) {
    const ready =
      action === "complete"
        ? service.status === "COMPLETED"
        : ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(service.status);
    if (!ready)
      blockers.push(
        service.service +
          (action === "complete" ? ": not completed" : ": arrangements not confirmed"),
      );
    else if (!service.linkedVendorValid)
      blockers.push(service.service + ": linked vendor engagement needs review");
  }
  return blockers;
}
