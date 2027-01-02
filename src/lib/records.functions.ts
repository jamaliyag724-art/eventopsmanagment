import { guardLinkedEventEdit } from "./client-lifecycle.server";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPrisma } from "@/lib/db";
import {
  requireTenantContext,
  requireOrganizationRole,
  OPERATOR_ROLES,
  ADMIN_ROLES,
  hasOrganizationRole,
} from "@/lib/tenant-context";
import {
  resourceKeys,
  recordDefinitions,
  type ResourceKey,
  type RecordRow,
} from "@/lib/records.config";
import type { Prisma } from "@/generated/prisma/client";

const resource = z.enum(resourceKeys);
const listInput = z.object({
  resource,
  page: z.number().int().min(0).max(10000).default(0),
  search: z.string().trim().max(150).default(""),
});
const saveInput = z.object({
  resource,
  id: z.string().min(1).max(128).optional(),
  values: z.record(z.string().max(60), z.string().max(4000)),
});
const deleteInput = z.object({ resource, id: z.string().min(1).max(128) });
const text = (max = 180) => z.string().trim().min(1).max(max);
const opt = (schema: z.ZodType<string>) =>
  z.union([schema, z.literal("")]).transform((v) => v || null);
const positiveInt = z
  .string()
  .regex(/^\d{1,6}$/)
  .transform(Number)
  .pipe(z.number().int().min(1).max(100000));
const money = z.string().regex(/^\d{1,10}(\.\d{1,2})?$/);
const optionalNum = (schema: z.ZodType<number>) =>
  z.union([schema, z.literal("")]).transform((v) => (v === "" ? null : v));
const date = (timed: boolean) =>
  z
    .string()
    .regex(timed ? /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/ : /^\d{4}-\d{2}-\d{2}$/)
    .transform((value) => new Date(value + (timed ? ":00+05:30" : "T12:00:00+05:30")))
    .pipe(z.date());
const optionalDate = (timed: boolean) =>
  z.union([date(timed), z.literal("")]).transform((v) => (v === "" ? null : v));
const pageSize = 50;
function display(value: unknown, kind?: string): string {
  if (value == null) return "";
  if (value instanceof Date) {
    const ist = new Date(value.getTime() + 330 * 60000).toISOString();
    return kind === "datetime" ? ist.slice(0, 16) : ist.slice(0, 10);
  }
  return String(value);
}
function row(resource: ResourceKey, data: { id: string }): RecordRow {
  const fields = recordDefinitions[resource].fields;
  return {
    id: data.id,
    values: Object.fromEntries(
      fields.map((f) => [f.key, display((data as Record<string, unknown>)[f.key], f.type)]),
    ),
  };
}
const selectors = {
  events: {
    id: true,
    name: true,
    eventType: true,
    status: true,
    startAt: true,
    endAt: true,
    city: true,
    venueName: true,
    budget: true,
    description: true,
  } as const,
  vendors: {
    id: true,
    name: true,
    category: true,
    contactName: true,
    email: true,
    phone: true,
    status: true,
    notes: true,
  } as const,
  engagements: {
    id: true,
    eventId: true,
    vendorId: true,
    serviceDescription: true,
    quoteAmount: true,
    status: true,
  } as const,
  workshops: {
    id: true,
    name: true,
    eventId: true,
    status: true,
    startAt: true,
    endAt: true,
    capacity: true,
    venueName: true,
    city: true,
    description: true,
  } as const,
  registrations: {
    id: true,
    workshopId: true,
    attendeeName: true,
    email: true,
    phone: true,
    status: true,
  } as const,
  expenses: {
    id: true,
    description: true,
    category: true,
    eventId: true,
    vendorId: true,
    amount: true,
    expenseDate: true,
    status: true,
  } as const,
  workforce: {
    id: true,
    displayName: true,
    jobTitle: true,
    department: true,
    email: true,
    phone: true,
    status: true,
    notes: true,
  } as const,
  shifts: {
    id: true,
    eventId: true,
    workforceMemberId: true,
    role: true,
    startAt: true,
    endAt: true,
    status: true,
    notes: true,
  } as const,
  sponsors: {
    id: true,
    name: true,
    category: true,
    contactName: true,
    email: true,
    phone: true,
    notes: true,
  } as const,
  sponsorships: {
    id: true,
    eventId: true,
    sponsorId: true,
    packageName: true,
    amount: true,
    status: true,
  } as const,
  venues: {
    id: true,
    name: true,
    city: true,
    address: true,
    capacity: true,
    contactName: true,
    email: true,
    phone: true,
    notes: true,
  } as const,
  resources: {
    id: true,
    name: true,
    category: true,
    venueId: true,
    quantity: true,
    status: true,
    notes: true,
  } as const,
  bookings: {
    id: true,
    resourceId: true,
    eventId: true,
    quantity: true,
    startAt: true,
    endAt: true,
    status: true,
    notes: true,
  } as const,
  incidents: {
    id: true,
    title: true,
    eventId: true,
    status: true,
    priority: true,
    description: true,
  } as const,
};
const schemas = {
  events: z
    .object({
      name: text(180),
      eventType: z.enum([
        "Conference",
        "Wedding",
        "Festival",
        "College festival",
        "Corporate event",
        "Exhibition",
        "Gala dinner",
        "Public festival",
        "Company meeting",
        "Partner forum",
        "Sports event",
      ]),
      status: z.enum(["PLANNING", "DRAFT", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
      startAt: date(false),
      endAt: optionalDate(false),
      city: text(180),
      venueName: opt(text(180)),
      budget: opt(money),
      description: opt(text(4000)),
    })
    .strict(),
  vendors: z
    .object({
      name: text(180),
      category: text(180),
      contactName: opt(text(180)),
      email: opt(
        z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
      ),
      phone: opt(text(180)),
      status: z.enum(["LEAD", "APPROVED", "CONTRACTED", "PREFERRED", "INACTIVE"]),
      notes: opt(text(4000)),
    })
    .strict(),
  engagements: z
    .object({
      eventId: text(128),
      vendorId: text(128),
      serviceDescription: opt(text(180)),
      quoteAmount: opt(money),
      status: z.enum(["PROPOSED", "CONFIRMED", "COMPLETED", "CANCELLED"]),
    })
    .strict(),
  workshops: z
    .object({
      name: text(180),
      eventId: opt(text(128)),
      status: z.enum(["DRAFT", "OPEN", "CLOSED", "COMPLETED", "CANCELLED"]),
      startAt: date(true),
      endAt: optionalDate(true),
      capacity: optionalNum(positiveInt),
      venueName: opt(text(180)),
      city: opt(text(180)),
      description: opt(text(4000)),
    })
    .strict(),
  registrations: z
    .object({
      workshopId: text(128),
      attendeeName: text(180),
      email: z
        .email()
        .max(254)
        .transform((v) => v.toLowerCase()),
      phone: opt(text(180)),
      status: z.enum(["REGISTERED", "ATTENDED", "CANCELLED"]),
    })
    .strict(),
  expenses: z
    .object({
      description: text(180),
      category: text(180),
      eventId: opt(text(128)),
      vendorId: opt(text(128)),
      amount: money,
      expenseDate: date(false),
      status: z.enum(["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"]),
    })
    .strict(),
  workforce: z
    .object({
      displayName: text(180),
      jobTitle: opt(text(180)),
      department: opt(text(180)),
      email: opt(
        z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
      ),
      phone: opt(text(180)),
      status: z.enum(["ACTIVE", "INACTIVE", "ON_LEAVE"]),
      notes: opt(text(4000)),
    })
    .strict(),
  shifts: z
    .object({
      eventId: text(128),
      workforceMemberId: text(128),
      role: text(180),
      startAt: date(true),
      endAt: date(true),
      status: z.enum(["SCHEDULED", "CHECKED_IN", "COMPLETED", "CANCELLED"]),
      notes: opt(text(4000)),
    })
    .strict(),
  sponsors: z
    .object({
      name: text(180),
      category: opt(text(180)),
      contactName: opt(text(180)),
      email: opt(
        z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
      ),
      phone: opt(text(180)),
      notes: opt(text(4000)),
    })
    .strict(),
  sponsorships: z
    .object({
      eventId: text(128),
      sponsorId: text(128),
      packageName: opt(text(180)),
      amount: opt(money),
      status: z.enum(["PROPOSED", "CONFIRMED", "DELIVERED", "CANCELLED"]),
    })
    .strict(),
  venues: z
    .object({
      name: text(180),
      city: text(180),
      address: opt(text(180)),
      capacity: optionalNum(positiveInt),
      contactName: opt(text(180)),
      email: opt(
        z
          .email()
          .max(254)
          .transform((v) => v.toLowerCase()),
      ),
      phone: opt(text(180)),
      notes: opt(text(4000)),
    })
    .strict(),
  resources: z
    .object({
      name: text(180),
      category: text(180),
      venueId: opt(text(128)),
      quantity: positiveInt,
      status: z.enum(["AVAILABLE", "MAINTENANCE", "RETIRED"]),
      notes: opt(text(4000)),
    })
    .strict(),
  bookings: z
    .object({
      resourceId: text(128),
      eventId: text(128),
      quantity: positiveInt,
      startAt: date(true),
      endAt: date(true),
      status: z.enum(["TENTATIVE", "CONFIRMED", "CANCELLED", "COMPLETED"]),
      notes: opt(text(4000)),
    })
    .strict(),
  incidents: z
    .object({
      title: text(180),
      eventId: text(128),
      status: z.enum(["OPEN", "IN_PROGRESS", "RESOLVED"]),
      priority: z.enum(["MEDIUM", "LOW", "HIGH", "URGENT"]),
      description: opt(text(4000)),
    })
    .strict(),
};
export const listRecords = createServerFn({ method: "GET" })
  .inputValidator(listInput)
  .handler(async ({ data }) => {
    const tenant = await requireTenantContext();
    const organizationId = tenant.organizationId;
    const db = getPrisma();

    const canWrite = hasOrganizationRole(
      tenant.role,
      data.resource === "expenses" ? ADMIN_ROLES : OPERATOR_ROLES,
    );
    const canDelete = hasOrganizationRole(tenant.role, ADMIN_ROLES);
    const opts = {
      skip: data.page * pageSize,
      take: pageSize,
      orderBy: { createdAt: "desc" as const },
    };
    switch (data.resource) {
      case "events": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.event.findMany({ where, ...opts, select: selectors.events }),
          db.event.count({ where }),
        ]);
        return { records: records.map((r) => row("events", r)), total, canWrite, canDelete };
      }
      case "vendors": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.vendor.findMany({ where, ...opts, select: selectors.vendors }),
          db.vendor.count({ where }),
        ]);
        return { records: records.map((r) => row("vendors", r)), total, canWrite, canDelete };
      }
      case "engagements": {
        const where = {
          organizationId,
          ...(data.search
            ? { serviceDescription: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.eventVendor.findMany({ where, ...opts, select: selectors.engagements }),
          db.eventVendor.count({ where }),
        ]);
        return { records: records.map((r) => row("engagements", r)), total, canWrite, canDelete };
      }
      case "workshops": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.workshop.findMany({ where, ...opts, select: selectors.workshops }),
          db.workshop.count({ where }),
        ]);
        return { records: records.map((r) => row("workshops", r)), total, canWrite, canDelete };
      }
      case "registrations": {
        const where = {
          organizationId,
          ...(data.search
            ? { attendeeName: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.workshopRegistration.findMany({ where, ...opts, select: selectors.registrations }),
          db.workshopRegistration.count({ where }),
        ]);
        return { records: records.map((r) => row("registrations", r)), total, canWrite, canDelete };
      }
      case "expenses": {
        const where = {
          organizationId,
          ...(data.search
            ? { description: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.expense.findMany({ where, ...opts, select: selectors.expenses }),
          db.expense.count({ where }),
        ]);
        return { records: records.map((r) => row("expenses", r)), total, canWrite, canDelete };
      }
      case "workforce": {
        const where = {
          organizationId,
          ...(data.search
            ? { displayName: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.workforceMember.findMany({ where, ...opts, select: selectors.workforce }),
          db.workforceMember.count({ where }),
        ]);
        return { records: records.map((r) => row("workforce", r)), total, canWrite, canDelete };
      }
      case "shifts": {
        const where = {
          organizationId,
          ...(data.search ? { role: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.shiftAssignment.findMany({ where, ...opts, select: selectors.shifts }),
          db.shiftAssignment.count({ where }),
        ]);
        return { records: records.map((r) => row("shifts", r)), total, canWrite, canDelete };
      }
      case "sponsors": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.sponsor.findMany({ where, ...opts, select: selectors.sponsors }),
          db.sponsor.count({ where }),
        ]);
        return { records: records.map((r) => row("sponsors", r)), total, canWrite, canDelete };
      }
      case "sponsorships": {
        const where = {
          organizationId,
          ...(data.search
            ? { packageName: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.sponsorship.findMany({ where, ...opts, select: selectors.sponsorships }),
          db.sponsorship.count({ where }),
        ]);
        return { records: records.map((r) => row("sponsorships", r)), total, canWrite, canDelete };
      }
      case "venues": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.venue.findMany({ where, ...opts, select: selectors.venues }),
          db.venue.count({ where }),
        ]);
        return { records: records.map((r) => row("venues", r)), total, canWrite, canDelete };
      }
      case "resources": {
        const where = {
          organizationId,
          ...(data.search ? { name: { contains: data.search, mode: "insensitive" as const } } : {}),
        };
        const [records, total] = await Promise.all([
          db.resource.findMany({ where, ...opts, select: selectors.resources }),
          db.resource.count({ where }),
        ]);
        return { records: records.map((r) => row("resources", r)), total, canWrite, canDelete };
      }
      case "bookings": {
        const where = {
          organizationId,
          ...(data.search
            ? { resourceId: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.resourceBooking.findMany({ where, ...opts, select: selectors.bookings }),
          db.resourceBooking.count({ where }),
        ]);
        return { records: records.map((r) => row("bookings", r)), total, canWrite, canDelete };
      }
      case "incidents": {
        const where = {
          organizationId,
          ...(data.search
            ? { title: { contains: data.search, mode: "insensitive" as const } }
            : {}),
        };
        const [records, total] = await Promise.all([
          db.incident.findMany({ where, ...opts, select: selectors.incidents }),
          db.incident.count({ where }),
        ]);
        return { records: records.map((r) => row("incidents", r)), total, canWrite, canDelete };
      }
    }
  });
export const listRecordOptions = createServerFn({ method: "GET" }).handler(async () => {
  const { organizationId } = await requireTenantContext();
  const db = getPrisma();
  const [events, vendors, workshops, workforce, sponsors, venues, resources] = await Promise.all([
    db.event.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
    db.vendor.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
    db.workshop.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
    db.workforceMember.findMany({
      where: { organizationId },
      select: { id: true, displayName: true },
      orderBy: { displayName: "asc" },
      take: 250,
    }),
    db.sponsor.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
    db.venue.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
    db.resource.findMany({
      where: { organizationId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
      take: 250,
    }),
  ]);
  return {
    events,
    vendors,
    workshops,
    workforce: workforce.map((p) => ({ id: p.id, name: p.displayName })),
    sponsors,
    venues,
    resources,
  };
});
export const saveRecord = createServerFn({ method: "POST" })
  .inputValidator(saveInput)
  .handler(async ({ data }) => {
    const tenant = await requireTenantContext();
    const { organizationId, userId } = tenant;
    const db = getPrisma();
    requireOrganizationRole(tenant, data.resource === "expenses" ? ADMIN_ROLES : OPERATOR_ROLES);
    return db.$transaction(
      async (tx) => {
        const id = data.id;
        let resultId: string;
        switch (data.resource) {
          case "events": {
            const values = schemas.events.parse(data.values);
            if (values.endAt && values.endAt < values.startAt)
              throw new Error("End must be on or after start.");
            if (values.status === "CANCELLED" && id) requireOrganizationRole(tenant, ADMIN_ROLES);
            if (id) {
              const linked = await guardLinkedEventEdit(tx, organizationId, id, values.status);
              // Generic event forms edit calendar dates only. Preserve the exact IST
              // time on customer events; rescheduling an approved brief is a separate workflow.
              if (
                linked &&
                (display(linked.startAt) !== display(values.startAt) ||
                  display(linked.endAt) !== display(values.endAt))
              )
                throw new Error(
                  "Customer event dates cannot be changed here. Review the agreed event brief.",
                );
              const result = await tx.event.updateMany({
                where: { id, organizationId },
                data: {
                  ...values,
                  ...(linked ? { startAt: linked.startAt, endAt: linked.endAt } : {}),
                },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.event.create({
                data: { organizationId, ...values, createdById: userId },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "vendors": {
            const values = schemas.vendors.parse(data.values);
            if (id) {
              const result = await tx.vendor.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.vendor.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "engagements": {
            const values = schemas.engagements.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (
              values.vendorId &&
              !(await tx.vendor.findFirst({
                where: { id: values.vendorId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected vendor is unavailable.");
            if (id) {
              const result = await tx.eventVendor.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.eventVendor.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "workshops": {
            const values = schemas.workshops.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected related event is unavailable.");
            if (values.endAt && values.endAt < values.startAt)
              throw new Error("End must be on or after start.");
            if (
              id &&
              values.capacity !== null &&
              (await tx.workshopRegistration.count({
                where: { organizationId, workshopId: id, status: { not: "CANCELLED" } },
              })) > values.capacity
            )
              throw new Error("Capacity cannot be lower than existing registrations.");
            if (id) {
              const result = await tx.workshop.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.workshop.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "registrations": {
            const values = schemas.registrations.parse(data.values);
            if (
              values.workshopId &&
              !(await tx.workshop.findFirst({
                where: { id: values.workshopId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected workshop is unavailable.");
            if (values.status !== "CANCELLED") {
              const workshop = await tx.workshop.findFirstOrThrow({
                where: { id: values.workshopId, organizationId },
                select: { capacity: true, status: true },
              });
              const used = await tx.workshopRegistration.count({
                where: {
                  organizationId,
                  workshopId: values.workshopId,
                  status: { not: "CANCELLED" },
                  ...(id ? { id: { not: id } } : {}),
                },
              });
              if (workshop.capacity !== null && used >= workshop.capacity)
                throw new Error("Workshop capacity has been reached.");
              if (!id && workshop.status !== "OPEN")
                throw new Error("Open registration on the workshop first.");
            }
            if (id) {
              const result = await tx.workshopRegistration.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.workshopRegistration.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "expenses": {
            const values = schemas.expenses.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (
              values.vendorId &&
              !(await tx.vendor.findFirst({
                where: { id: values.vendorId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected vendor is unavailable.");
            const prior = id
              ? await tx.expense.findFirst({
                  where: { id, organizationId },
                  select: {
                    status: true,
                    approvedById: true,
                    paidAt: true,
                    amount: true,
                    eventId: true,
                    vendorId: true,
                    description: true,
                    category: true,
                    expenseDate: true,
                  },
                })
              : null;
            if (id && !prior) throw new Error("Expense not found.");
            if (!prior && !["DRAFT", "SUBMITTED"].includes(values.status))
              throw new Error("New expenses must be draft or submitted.");
            if (prior?.status === "PAID") throw new Error("Paid expenses are locked.");
            const transitions: Record<string, string[]> = {
              DRAFT: ["DRAFT", "SUBMITTED"],
              SUBMITTED: ["SUBMITTED", "APPROVED", "REJECTED"],
              REJECTED: ["REJECTED", "DRAFT"],
              APPROVED: ["APPROVED", "PAID"],
            };
            if (prior && !transitions[prior.status]?.includes(values.status))
              throw new Error("Invalid expense status transition.");
            if (
              prior &&
              ["SUBMITTED", "APPROVED"].includes(prior.status) &&
              (prior.amount.toFixed(2) !== Number(values.amount).toFixed(2) ||
                prior.eventId !== values.eventId ||
                prior.vendorId !== values.vendorId ||
                prior.description !== values.description ||
                prior.category !== values.category ||
                prior.expenseDate.getTime() !== values.expenseDate.getTime())
            )
              throw new Error(
                "Submitted and approved expense details are locked. Reject and return to draft to correct a submitted expense.",
              );
            const finance = {
              approvedById:
                values.status === "APPROVED"
                  ? (prior?.approvedById ?? userId)
                  : values.status === "PAID"
                    ? (prior?.approvedById ?? userId)
                    : null,
              paidAt: values.status === "PAID" ? new Date() : null,
            };
            if (id) {
              const result = await tx.expense.updateMany({
                where: { id, organizationId },
                data: { ...values, ...finance },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.expense.create({
                data: { organizationId, ...values, createdById: userId, ...finance },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "workforce": {
            const values = schemas.workforce.parse(data.values);
            if (id) {
              const result = await tx.workforceMember.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.workforceMember.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "shifts": {
            const values = schemas.shifts.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (
              values.workforceMemberId &&
              !(await tx.workforceMember.findFirst({
                where: { id: values.workforceMemberId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected team member is unavailable.");
            if (values.endAt <= values.startAt) throw new Error("End must be after start.");
            if (
              values.status !== "CANCELLED" &&
              values.status !== "COMPLETED" &&
              (await tx.shiftAssignment.findFirst({
                where: {
                  organizationId,
                  workforceMemberId: values.workforceMemberId,
                  status: { in: ["SCHEDULED", "CHECKED_IN"] },
                  startAt: { lt: values.endAt },
                  endAt: { gt: values.startAt },
                  ...(id ? { id: { not: id } } : {}),
                },
              }))
            )
              throw new Error("This person is already assigned during that time.");
            if (id) {
              const result = await tx.shiftAssignment.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.shiftAssignment.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "sponsors": {
            const values = schemas.sponsors.parse(data.values);
            if (id) {
              const result = await tx.sponsor.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.sponsor.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "sponsorships": {
            const values = schemas.sponsorships.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (
              values.sponsorId &&
              !(await tx.sponsor.findFirst({
                where: { id: values.sponsorId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected sponsor is unavailable.");
            if (id) {
              const result = await tx.sponsorship.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.sponsorship.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "venues": {
            const values = schemas.venues.parse(data.values);
            if (id) {
              const result = await tx.venue.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.venue.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "resources": {
            const values = schemas.resources.parse(data.values);
            if (
              values.venueId &&
              !(await tx.venue.findFirst({
                where: { id: values.venueId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected venue is unavailable.");
            if (id) {
              const prior = await tx.resource.findFirst({
                where: { id, organizationId },
                select: { quantity: true, status: true },
              });
              if (!prior) throw new Error("Resource not found.");
              if (
                (values.quantity < prior.quantity || values.status !== "AVAILABLE") &&
                (await tx.resourceBooking.findFirst({
                  where: {
                    organizationId,
                    resourceId: id,
                    status: { in: ["TENTATIVE", "CONFIRMED"] },
                    endAt: { gt: new Date() },
                  },
                  select: { id: true },
                }))
              )
                throw new Error(
                  "Resolve future active bookings before reducing inventory or taking a resource offline.",
                );
              const result = await tx.resource.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.resource.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "bookings": {
            const values = schemas.bookings.parse(data.values);
            if (
              values.resourceId &&
              !(await tx.resource.findFirst({
                where: { id: values.resourceId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected resource is unavailable.");
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (values.endAt && values.endAt < values.startAt)
              throw new Error("End must be on or after start.");
            if (values.endAt <= values.startAt)
              throw new Error("Booking must have a positive duration.");
            if (values.status === "CONFIRMED" || values.status === "TENTATIVE") {
              const resource = await tx.resource.findFirstOrThrow({
                where: { id: values.resourceId, organizationId },
                select: { quantity: true, status: true },
              });
              if (resource.status !== "AVAILABLE") throw new Error("Resource is unavailable.");
              const overlap = await tx.resourceBooking.aggregate({
                where: {
                  organizationId,
                  resourceId: values.resourceId,
                  status: { in: ["CONFIRMED", "TENTATIVE"] },
                  startAt: { lt: values.endAt },
                  endAt: { gt: values.startAt },
                  ...(id ? { id: { not: id } } : {}),
                },
                _sum: { quantity: true },
              });
              if ((overlap._sum.quantity ?? 0) + values.quantity > resource.quantity)
                throw new Error("Not enough units are available in that time window.");
            }
            if (id) {
              const result = await tx.resourceBooking.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.resourceBooking.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
          case "incidents": {
            const values = schemas.incidents.parse(data.values);
            if (
              values.eventId &&
              !(await tx.event.findFirst({
                where: { id: values.eventId, organizationId },
                select: { id: true },
              }))
            )
              throw new Error("Selected event is unavailable.");
            if (id) {
              const result = await tx.incident.updateMany({
                where: { id, organizationId },
                data: { ...values },
              });
              if (result.count !== 1) throw new Error("Record not found.");
              resultId = id;
            } else {
              const result = await tx.incident.create({
                data: { organizationId, ...values },
                select: { id: true },
              });
              resultId = result.id;
            }
            break;
          }
        }
        await tx.auditLog.create({
          data: {
            organizationId,
            actorId: userId,
            action: id ? "record.updated" : "record.created",
            entityType: data.resource,
            entityId: resultId,
          },
        });
        return { id: resultId };
      },
      { isolationLevel: "Serializable" },
    );
  });
export const removeRecord = createServerFn({ method: "POST" })
  .inputValidator(deleteInput)
  .handler(async ({ data }) => {
    const tenant = await requireTenantContext();
    requireOrganizationRole(tenant, ADMIN_ROLES);
    const { organizationId, userId } = tenant;
    return getPrisma().$transaction(
      async (tx) => {
        let count: number;
        switch (data.resource) {
          case "events":
            await guardLinkedEventEdit(tx, organizationId, data.id);
            count = (
              await tx.event.updateMany({
                where: { id: data.id, organizationId },
                data: { status: "CANCELLED" },
              })
            ).count;
            break;
          case "vendors":
            count = (await tx.vendor.deleteMany({ where: { id: data.id, organizationId } })).count;
            break;
          case "engagements":
            count = (await tx.eventVendor.deleteMany({ where: { id: data.id, organizationId } }))
              .count;
            break;
          case "workshops":
            count = (await tx.workshop.deleteMany({ where: { id: data.id, organizationId } }))
              .count;
            break;
          case "registrations":
            count = (
              await tx.workshopRegistration.deleteMany({ where: { id: data.id, organizationId } })
            ).count;
            break;
          case "expenses":
            count = (
              await tx.expense.deleteMany({
                where: { id: data.id, organizationId, status: "DRAFT" },
              })
            ).count;
            break;
          case "workforce":
            count = (
              await tx.workforceMember.deleteMany({ where: { id: data.id, organizationId } })
            ).count;
            break;
          case "shifts":
            count = (
              await tx.shiftAssignment.deleteMany({ where: { id: data.id, organizationId } })
            ).count;
            break;
          case "sponsors":
            count = (await tx.sponsor.deleteMany({ where: { id: data.id, organizationId } })).count;
            break;
          case "sponsorships":
            count = (await tx.sponsorship.deleteMany({ where: { id: data.id, organizationId } }))
              .count;
            break;
          case "venues":
            count = (await tx.venue.deleteMany({ where: { id: data.id, organizationId } })).count;
            break;
          case "resources":
            count = (await tx.resource.deleteMany({ where: { id: data.id, organizationId } }))
              .count;
            break;
          case "bookings":
            count = (
              await tx.resourceBooking.deleteMany({ where: { id: data.id, organizationId } })
            ).count;
            break;
          case "incidents":
            count = (await tx.incident.deleteMany({ where: { id: data.id, organizationId } }))
              .count;
            break;
        }
        if (count !== 1)
          throw new Error("Record not found or cannot be removed in its current state.");
        await tx.auditLog.create({
          data: {
            organizationId,
            actorId: userId,
            action: data.resource === "events" ? "event.cancelled" : "record.deleted",
            entityType: data.resource,
            entityId: data.id,
          },
        });
        return { success: true };
      },
      { isolationLevel: "Serializable" },
    );
  });
