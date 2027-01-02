import { recordClientActivity } from "./client-communication.server";
import { workflowLabel } from "./client-workflow";
import { getPrisma } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { SERVICE_OPTIONS } from "./client-workflow";
import { serviceTrackingEnabled, type ServiceUpdate } from "./client-services";

type Tx = Prisma.TransactionClient;
type Agency = { organizationId: string; userId: string };
export const clientServicesEnabled = () =>
  serviceTrackingEnabled(
    process.env["UTSAV_ENABLE_CLIENT_WORKFLOW"] === "true",
    process.env["UTSAV_ENABLE_SERVICE_TRACKING"],
  );
function requireTracking() {
  if (!clientServicesEnabled()) throw new Error("Service tracking is not enabled.");
}
const customerServiceSelect = {
  id: true,
  service: true,
  status: true,
  targetDate: true,
  customerUpdate: true,
  updatedAt: true,
} as const;

async function write<T>(fn: (tx: Tx) => Promise<T>) {
  requireTracking();
  for (let i = 0; i < 6; i++) {
    try {
      return await getPrisma().$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (!(e && typeof e === "object" && "code" in e && e.code === "P2034") || i === 5) throw e;
      // A competing transaction may still be committing. Avoid retrying in a
      // tight loop against the same serialization conflict; all work is atomic.
      await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** i + Math.random() * 25));
    }
  }
  throw new Error("Service plan changed. Refresh and try again.");
}
async function scoped(tx: Tx, agency: Agency, requestId: string) {
  const row = await tx.clientRequest.findFirst({
    where: {
      id: requestId,
      organizationId: agency.organizationId,
      status: "CONVERTED",
      organization: { disabledAt: null },
    },
    select: {
      id: true,
      organizationId: true,
      eventId: true,
      services: true,
      event: { select: { status: true } },
    },
  });
  if (!row?.eventId || !row.event) throw new Error("Converted request not found.");
  return { ...row, eventId: row.eventId, event: row.event };
}
function requireEditable(status: string) {
  if (status === "CANCELLED") throw new Error("This event is cancelled.");
  if (status === "COMPLETED")
    throw new Error("This event is completed. The service plan is read-only.");
}
async function audit(
  tx: Tx,
  agency: Agency,
  requestId: string,
  action: string,
  metadata: Prisma.InputJsonObject,
) {
  await tx.auditLog.create({
    data: {
      actorId: agency.userId,
      organizationId: agency.organizationId,
      entityType: "ClientRequest",
      entityId: requestId,
      action,
      metadata,
    },
  });
}

// Called inside the conversion transaction or by the explicit initializer for existing events.
// Initial entries are a planning checklist, not confirmation that a service was booked.
export async function seedClientServices(
  tx: Tx,
  agency: Agency,
  requestId: string,
  services: string[],
) {
  requireTracking();
  const requested = [...new Set(services)].filter((s) =>
    (SERVICE_OPTIONS as readonly string[]).includes(s),
  );
  if (!requested.length) throw new Error("No valid requested services.");
  const result = await tx.clientService.createMany({
    data: requested.map((service) => ({
      requestId,
      organizationId: agency.organizationId,
      service,
    })),
    skipDuplicates: true,
  });
  if (result.count > 0) {
    await audit(tx, agency, requestId, "client.services.initialized", { count: result.count });
    await recordClientActivity(tx, {
      requestId,
      organizationId: agency.organizationId,
      actorId: agency.userId,
      recipient: "CUSTOMER",
      kind: "SERVICE_PLAN_READY",
    });
  }
  return { count: result.count };
}
export async function initializeServicePlan(agency: Agency, requestId: string) {
  return write(async (tx) => {
    const row = await scoped(tx, agency, requestId);
    requireEditable(row.event.status);
    return seedClientServices(tx, agency, row.id, row.services);
  });
}

export async function agencyServicePlan(agency: Agency, requestId: string) {
  requireTracking();
  const db = getPrisma();
  const row = await scoped(db, agency, requestId);
  const [items, engagements] = await Promise.all([
    db.clientService.findMany({
      where: { requestId, organizationId: agency.organizationId },
      select: { ...customerServiceSelect, version: true, eventVendorId: true },
      orderBy: { service: "asc" },
    }),
    db.eventVendor.findMany({
      where: {
        organizationId: agency.organizationId,
        eventId: row.eventId,
        status: { not: "CANCELLED" },
        vendor: { status: { not: "INACTIVE" } },
      },
      select: { id: true, status: true, vendor: { select: { name: true, category: true } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take: 100,
    }),
  ]);
  const permitted = new Set(engagements.map((v) => v.id));
  return {
    eventStatus: row.event.status,
    items: items.map((item) => ({
      ...item,
      eventVendorId:
        item.eventVendorId && permitted.has(item.eventVendorId) ? item.eventVendorId : null,
      unavailableEngagement: !!item.eventVendorId && !permitted.has(item.eventVendorId),
    })),
    engagements,
  };
}

// Customer authorization uses their account ID, not active workspace membership or caller-supplied scope.
export async function customerServicePlan(userId: string, requestId: string) {
  requireTracking();
  const row = await getPrisma().clientRequest.findFirst({
    where: {
      id: requestId,
      customerId: userId,
      status: "CONVERTED",
      organization: { disabledAt: null },
      eventId: { not: null },
    },
    select: {
      event: { select: { status: true } },
      servicePlan: { select: customerServiceSelect, orderBy: { service: "asc" } },
    },
  });
  if (!row?.event) throw new Error("Service plan not found.");
  return { eventStatus: row.event.status, items: row.servicePlan };
}

export async function updateServicePlan(agency: Agency, input: ServiceUpdate) {
  return write(async (tx) => {
    const row = await scoped(tx, agency, input.requestId);
    requireEditable(row.event.status);
    const service = await tx.clientService.findFirst({
      where: { id: input.serviceId, requestId: row.id, organizationId: agency.organizationId },
      select: { id: true, version: true, status: true, service: true },
    });
    if (!service) throw new Error("Service not found.");
    if (service.version !== input.version)
      throw new Error("Service changed. Refresh and try again.");
    if (input.eventVendorId) {
      const engagement = await tx.eventVendor.findFirst({
        where: {
          id: input.eventVendorId,
          eventId: row.eventId,
          organizationId: agency.organizationId,
          status: { not: "CANCELLED" },
          vendor: { status: { not: "INACTIVE" } },
        },
        select: { status: true },
      });
      if (!engagement) throw new Error("Choose a vendor engagement for this event.");
      if (
        ["CONFIRMED", "IN_PROGRESS", "COMPLETED"].includes(input.status) &&
        !["CONFIRMED", "COMPLETED"].includes(engagement.status)
      )
        throw new Error(
          "Confirm the vendor engagement in Vendors before reporting this service as confirmed.",
        );
    }
    const result = await tx.clientService.updateMany({
      where: {
        id: service.id,
        organizationId: agency.organizationId,
        requestId: row.id,
        version: input.version,
      },
      data: {
        status: input.status,
        targetDate: input.targetDate ? new Date(input.targetDate + "T00:00:00.000Z") : null,
        customerUpdate: input.customerUpdate || null,
        eventVendorId: input.eventVendorId || null,
        version: { increment: 1 },
      },
    });
    if (result.count !== 1) throw new Error("Service changed. Refresh and try again.");
    await audit(tx, agency, row.id, "client.service.updated", {
      serviceId: service.id,
      previousStatus: service.status,
      status: input.status,
    });
    await recordClientActivity(tx, {
      requestId: row.id,
      organizationId: agency.organizationId,
      actorId: agency.userId,
      recipient: "CUSTOMER",
      kind: "SERVICE_UPDATED",
      detail: service.service + " · " + workflowLabel(input.status),
    });
    return { status: input.status };
  });
}
export type AgencyServicePlan = Awaited<ReturnType<typeof agencyServicePlan>>;
export type CustomerServicePlan = Awaited<ReturnType<typeof customerServicePlan>>;
