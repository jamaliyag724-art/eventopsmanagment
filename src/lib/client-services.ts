import { z } from "zod";

export const SERVICE_STATUSES = [
  "PENDING",
  "NOT_IN_SCOPE",
  "SOURCING",
  "CONFIRMED",
  "IN_PROGRESS",
  "COMPLETED",
  "BLOCKED",
] as const;
const id = z.string().trim().min(1).max(128);
export const servicePlanRequest = z.object({ requestId: id });
export const serviceUpdateSchema = servicePlanRequest
  .extend({
    serviceId: id,
    version: z.number().int().min(0).max(2147483646),
    status: z.enum(SERVICE_STATUSES),
    targetDate: z.union([z.iso.date(), z.literal("")]),
    customerUpdate: z.string().trim().max(600),
    eventVendorId: z.union([id, z.literal("")]),
  })
  .refine(
    (data) =>
      !["CONFIRMED", "IN_PROGRESS", "COMPLETED", "BLOCKED", "NOT_IN_SCOPE"].includes(data.status) ||
      data.customerUpdate.length >= 3,
    { message: "Provide a customer-facing update for this status.", path: ["customerUpdate"] },
  )
  .refine((data) => data.status !== "NOT_IN_SCOPE" || !data.eventVendorId, {
    message: "Remove the vendor link for a service outside the approved scope.",
    path: ["eventVendorId"],
  });
export type ServiceUpdate = z.infer<typeof serviceUpdateSchema>;

export const serviceTrackingEnabled = (clientEnabled: boolean, flag: string | undefined) =>
  clientEnabled && flag === "true";

export function deliveryCounts(items: ReadonlyArray<{ status: string }>) {
  return {
    total: items.filter((s) => s.status !== "NOT_IN_SCOPE").length,
    excluded: items.filter((s) => s.status === "NOT_IN_SCOPE").length,
    completed: items.filter((s) => s.status === "COMPLETED").length,
    blocked: items.filter((s) => s.status === "BLOCKED").length,
  };
}
