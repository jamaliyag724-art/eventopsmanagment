import { getPrisma } from "@/lib/db";
import { requirePlatformAdmin } from "@/lib/tenant-context";
import type { Prisma } from "@/generated/prisma/client";
import { adminRecordsInput, type AdminRecordPage } from "@/lib/admin-records.config";

const PAGE_SIZE = 50;
function labelFor(field: string) {
  const labels: Record<string, string> = {
    id: "Record ID",
    organization: "Workspace",
    organizationId: "Workspace ID",
    userId: "User ID",
    sizeBytes: "Size (bytes)",
    mimeType: "File format",
    emailVerified: "Email verified",
    platformRole: "Platform role",
    demoPlan: "Demo plan",
    disabledAt: "Suspended at",
  };
  return (
    labels[field] ??
    field.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase())
  );
}
function display(value: unknown): string {
  if (value == null) return "—";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") {
    // Only statically selected display relations and Prisma Decimal values reach here.
    if ("name" in value || "displayName" in value) {
      return Object.values(value).map(display).join(" · ");
    }
    return String(value);
  }
  return String(value);
}

// Platform-wide reads are intentional here and must never be exposed to normal tenant roles.
export async function readPlatformRecords(input: unknown): Promise<AdminRecordPage> {
  await requirePlatformAdmin();
  const { resource, page, search } = adminRecordsInput.parse(input);
  const db = getPrisma();
  const pagination = { skip: page * PAGE_SIZE, take: PAGE_SIZE };
  const contains = { contains: search, mode: "insensitive" as const };
  async function result(
    fields: readonly string[],
    rows: Promise<readonly object[]>,
    total: Promise<number>,
  ): Promise<AdminRecordPage> {
    const [records, count] = await Promise.all([rows, total]);
    return {
      page,
      pageSize: PAGE_SIZE,
      total: count,
      columns: fields.map((key) => ({ key, label: labelFor(key) })),
      rows: records.map((row) =>
        Object.fromEntries(
          fields.map((key) => [key, display((row as Record<string, unknown>)[key])]),
        ),
      ),
    };
  }
  switch (resource) {
    case "users": {
      const where: Prisma.UserWhereInput = search
        ? { OR: [{ name: contains }, { email: contains }, { id: contains }] }
        : {};
      return result(
        ["name", "email", "platformRole", "emailVerified", "disabledAt", "createdAt", "id"],
        db.user.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            email: true,
            platformRole: true,
            emailVerified: true,
            disabledAt: true,
            createdAt: true,
            id: true,
          },
        }),
        db.user.count({ where }),
      );
    }
    case "organizations": {
      const where: Prisma.OrganizationWhereInput = search
        ? { OR: [{ name: contains }, { slug: contains }, { id: contains }] }
        : {};
      return result(
        ["name", "slug", "demoPlan", "disabledAt", "createdAt", "id"],
        db.organization.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            slug: true,
            demoPlan: true,
            disabledAt: true,
            createdAt: true,
            id: true,
          },
        }),
        db.organization.count({ where }),
      );
    }
    case "members": {
      const where: Prisma.MemberWhereInput = search
        ? {
            OR: [
              { role: contains },
              { id: contains },
              { organization: { name: contains } },
              { user: { name: contains } },
              { user: { email: contains } },
            ],
          }
        : {};
      return result(
        ["role", "organization", "createdAt", "id", "organizationId", "user", "userId"],
        db.member.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            role: true,
            createdAt: true,
            id: true,
            organizationId: true,
            userId: true,
            organization: { select: { name: true } },
            user: { select: { name: true, email: true } },
          },
        }),
        db.member.count({ where }),
      );
    }
    case "invitations": {
      const where: Prisma.InvitationWhereInput = search
        ? {
            OR: [
              { email: contains },
              { role: contains },
              { status: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        ["email", "organization", "role", "status", "expiresAt", "createdAt", "organizationId"],
        db.invitation.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            email: true,
            role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.invitation.count({ where }),
      );
    }
    case "events": {
      const where: Prisma.EventWhereInput = search
        ? {
            OR: [
              { name: contains },
              { eventType: contains },
              { city: contains },
              { venueName: contains },
              { description: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "eventType",
          "status",
          "startAt",
          "endAt",
          "city",
          "venueName",
          "budget",
          "currency",
          "description",
          "timezone",
          "state",
          "country",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
        ],
        db.event.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            eventType: true,
            status: true,
            startAt: true,
            endAt: true,
            city: true,
            venueName: true,
            budget: true,
            currency: true,
            description: true,
            timezone: true,
            state: true,
            country: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.event.count({ where }),
      );
    }
    case "tasks": {
      const where: Prisma.TaskWhereInput = search
        ? {
            OR: [
              { title: contains },
              { description: contains },
              { id: contains },
              { event: { name: contains } },
              { organization: { name: contains } },
              { assignee: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "title",
          "organization",
          "status",
          "priority",
          "dueAt",
          "event",
          "assignee",
          "completedAt",
          "description",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
          "assigneeId",
        ],
        db.task.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            title: true,
            status: true,
            priority: true,
            dueAt: true,
            completedAt: true,
            description: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            assigneeId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            assignee: { select: { name: true } },
          },
        }),
        db.task.count({ where }),
      );
    }
    case "vendors": {
      const where: Prisma.VendorWhereInput = search
        ? {
            OR: [
              { name: contains },
              { category: contains },
              { contactName: contains },
              { email: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "category",
          "status",
          "contactName",
          "email",
          "phone",
          "notes",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
        ],
        db.vendor.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            category: true,
            status: true,
            contactName: true,
            email: true,
            phone: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.vendor.count({ where }),
      );
    }
    case "engagements": {
      const where: Prisma.EventVendorWhereInput = search
        ? {
            OR: [
              { serviceDescription: contains },
              { status: contains },
              { id: contains },
              { event: { name: contains } },
              { vendor: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "serviceDescription",
          "organization",
          "status",
          "quoteAmount",
          "currency",
          "event",
          "vendor",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
          "vendorId",
        ],
        db.eventVendor.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            serviceDescription: true,
            status: true,
            quoteAmount: true,
            currency: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            vendorId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            vendor: { select: { name: true } },
          },
        }),
        db.eventVendor.count({ where }),
      );
    }
    case "expenses": {
      const where: Prisma.ExpenseWhereInput = search
        ? {
            OR: [
              { description: contains },
              { category: contains },
              { id: contains },
              { event: { name: contains } },
              { vendor: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "description",
          "organization",
          "category",
          "status",
          "amount",
          "event",
          "vendor",
          "currency",
          "expenseDate",
          "paidAt",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
          "vendorId",
        ],
        db.expense.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            description: true,
            category: true,
            status: true,
            amount: true,
            currency: true,
            expenseDate: true,
            paidAt: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            vendorId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            vendor: { select: { name: true } },
          },
        }),
        db.expense.count({ where }),
      );
    }
    case "workforce": {
      const where: Prisma.WorkforceMemberWhereInput = search
        ? {
            OR: [
              { displayName: contains },
              { jobTitle: contains },
              { department: contains },
              { email: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "displayName",
          "organization",
          "jobTitle",
          "department",
          "status",
          "email",
          "phone",
          "notes",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "userId",
        ],
        db.workforceMember.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            displayName: true,
            jobTitle: true,
            department: true,
            status: true,
            email: true,
            phone: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            userId: true,
            organization: { select: { name: true } },
          },
        }),
        db.workforceMember.count({ where }),
      );
    }
    case "shifts": {
      const where: Prisma.ShiftAssignmentWhereInput = search
        ? {
            OR: [
              { role: contains },
              { status: contains },
              { id: contains },
              { event: { name: contains } },
              { workforceMember: { displayName: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "role",
          "organization",
          "status",
          "startAt",
          "endAt",
          "event",
          "workforceMember",
          "notes",
          "createdAt",
          "id",
          "organizationId",
          "eventId",
          "workforceMemberId",
        ],
        db.shiftAssignment.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            role: true,
            status: true,
            startAt: true,
            endAt: true,
            notes: true,
            createdAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            workforceMemberId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            workforceMember: { select: { displayName: true } },
          },
        }),
        db.shiftAssignment.count({ where }),
      );
    }
    case "sponsors": {
      const where: Prisma.SponsorWhereInput = search
        ? {
            OR: [
              { name: contains },
              { category: contains },
              { contactName: contains },
              { email: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "category",
          "contactName",
          "email",
          "phone",
          "notes",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
        ],
        db.sponsor.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            category: true,
            contactName: true,
            email: true,
            phone: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.sponsor.count({ where }),
      );
    }
    case "sponsorships": {
      const where: Prisma.SponsorshipWhereInput = search
        ? {
            OR: [
              { packageName: contains },
              { status: contains },
              { id: contains },
              { event: { name: contains } },
              { sponsor: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "packageName",
          "organization",
          "status",
          "amount",
          "currency",
          "event",
          "sponsor",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
          "sponsorId",
        ],
        db.sponsorship.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            packageName: true,
            status: true,
            amount: true,
            currency: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            sponsorId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            sponsor: { select: { name: true } },
          },
        }),
        db.sponsorship.count({ where }),
      );
    }
    case "venues": {
      const where: Prisma.VenueWhereInput = search
        ? {
            OR: [
              { name: contains },
              { city: contains },
              { address: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "city",
          "capacity",
          "country",
          "state",
          "address",
          "contactName",
          "email",
          "phone",
          "notes",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
        ],
        db.venue.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            city: true,
            capacity: true,
            country: true,
            state: true,
            address: true,
            contactName: true,
            email: true,
            phone: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.venue.count({ where }),
      );
    }
    case "resources": {
      const where: Prisma.ResourceWhereInput = search
        ? {
            OR: [
              { name: contains },
              { category: contains },
              { status: contains },
              { id: contains },
              { venue: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "category",
          "status",
          "quantity",
          "venue",
          "notes",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "venueId",
        ],
        db.resource.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            category: true,
            status: true,
            quantity: true,
            notes: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            venueId: true,
            organization: { select: { name: true } },
            venue: { select: { name: true } },
          },
        }),
        db.resource.count({ where }),
      );
    }
    case "bookings": {
      const where: Prisma.ResourceBookingWhereInput = search
        ? {
            OR: [
              { id: contains },
              { resource: { name: contains } },
              { event: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "status",
          "organization",
          "quantity",
          "startAt",
          "endAt",
          "resource",
          "event",
          "notes",
          "createdAt",
          "id",
          "organizationId",
          "resourceId",
          "eventId",
        ],
        db.resourceBooking.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            status: true,
            quantity: true,
            startAt: true,
            endAt: true,
            notes: true,
            createdAt: true,
            id: true,
            organizationId: true,
            resourceId: true,
            eventId: true,
            organization: { select: { name: true } },
            resource: { select: { name: true } },
            event: { select: { name: true } },
          },
        }),
        db.resourceBooking.count({ where }),
      );
    }
    case "workshops": {
      const where: Prisma.WorkshopWhereInput = search
        ? {
            OR: [
              { name: contains },
              { status: contains },
              { city: contains },
              { venueName: contains },
              { id: contains },
              { event: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "name",
          "organization",
          "status",
          "startAt",
          "endAt",
          "event",
          "capacity",
          "city",
          "venueName",
          "description",
          "timezone",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
        ],
        db.workshop.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            status: true,
            startAt: true,
            endAt: true,
            capacity: true,
            city: true,
            venueName: true,
            description: true,
            timezone: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
          },
        }),
        db.workshop.count({ where }),
      );
    }
    case "registrations": {
      const where: Prisma.WorkshopRegistrationWhereInput = search
        ? {
            OR: [
              { attendeeName: contains },
              { email: contains },
              { status: contains },
              { id: contains },
              { workshop: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "attendeeName",
          "organization",
          "email",
          "phone",
          "status",
          "workshop",
          "createdAt",
          "id",
          "organizationId",
          "workshopId",
        ],
        db.workshopRegistration.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            attendeeName: true,
            email: true,
            phone: true,
            status: true,
            createdAt: true,
            id: true,
            organizationId: true,
            workshopId: true,
            organization: { select: { name: true } },
            workshop: { select: { name: true } },
          },
        }),
        db.workshopRegistration.count({ where }),
      );
    }
    case "documents": {
      const where: Prisma.DocumentWhereInput = search
        ? {
            OR: [
              { fileName: contains },
              { mimeType: contains },
              { category: contains },
              { id: contains },
              { event: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "fileName",
          "organization",
          "mimeType",
          "category",
          "sizeBytes",
          "event",
          "uploadedBy",
          "createdAt",
          "id",
          "organizationId",
          "eventId",
        ],
        db.document.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            fileName: true,
            mimeType: true,
            category: true,
            sizeBytes: true,
            createdAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
            uploadedBy: { select: { name: true } },
          },
        }),
        db.document.count({ where }),
      );
    }
    case "incidents": {
      const where: Prisma.IncidentWhereInput = search
        ? {
            OR: [
              { title: contains },
              { status: contains },
              { priority: contains },
              { id: contains },
              { event: { name: contains } },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "title",
          "organization",
          "status",
          "priority",
          "description",
          "event",
          "createdAt",
          "updatedAt",
          "id",
          "organizationId",
          "eventId",
        ],
        db.incident.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            title: true,
            status: true,
            priority: true,
            description: true,
            createdAt: true,
            updatedAt: true,
            id: true,
            organizationId: true,
            eventId: true,
            organization: { select: { name: true } },
            event: { select: { name: true } },
          },
        }),
        db.incident.count({ where }),
      );
    }
    case "enquiries": {
      const where: Prisma.ContactEnquiryWhereInput = search
        ? {
            OR: [
              { name: contains },
              { email: contains },
              { company: contains },
              { status: contains },
              { message: contains },
              { id: contains },
            ],
          }
        : {};
      return result(
        ["name", "email", "company", "phone", "status", "message", "createdAt", "updatedAt", "id"],
        db.contactEnquiry.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            name: true,
            email: true,
            company: true,
            phone: true,
            status: true,
            message: true,
            createdAt: true,
            updatedAt: true,
            id: true,
          },
        }),
        db.contactEnquiry.count({ where }),
      );
    }
    case "payments": {
      const where: Prisma.DemoPaymentWhereInput = search
        ? {
            OR: [
              { plan: contains },
              { status: contains },
              { id: contains },
              { organization: { name: contains } },
            ],
          }
        : {};
      return result(
        ["plan", "organization", "amount", "status", "createdAt", "id", "organizationId"],
        db.demoPayment.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            plan: true,
            amount: true,
            status: true,
            createdAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
          },
        }),
        db.demoPayment.count({ where }),
      );
    }
    case "audit": {
      const where: Prisma.AuditLogWhereInput = search
        ? {
            OR: [
              { action: contains },
              { entityType: contains },
              { entityId: contains },
              { id: contains },
              { organization: { name: contains } },
              { actor: { name: contains } },
            ],
          }
        : {};
      return result(
        [
          "action",
          "organization",
          "entityType",
          "entityId",
          "createdAt",
          "actor",
          "id",
          "organizationId",
        ],
        db.auditLog.findMany({
          where,
          ...pagination,
          orderBy: [{ createdAt: "desc" }, { id: "asc" }],
          select: {
            action: true,
            entityType: true,
            entityId: true,
            createdAt: true,
            id: true,
            organizationId: true,
            organization: { select: { name: true } },
            actor: { select: { name: true } },
          },
        }),
        db.auditLog.count({ where }),
      );
    }
    case "traffic": {
      const where: Prisma.PublicPageViewWhereInput = search ? { OR: [{ path: contains }] } : {};
      return result(
        ["path", "day", "views"],
        db.publicPageView.findMany({
          where,
          ...pagination,
          orderBy: [{ day: "desc" }, { path: "asc" }],
          select: { path: true, day: true, views: true },
        }),
        db.publicPageView.count({ where }),
      );
    }
  }
}
