// Client-safe resource metadata; no database implementation or secrets.
export type RecordField = {
  key: string;
  label: string;
  type:
    "text" | "textarea" | "email" | "number" | "money" | "date" | "datetime" | "select" | "link";
  required: boolean;
  options?: string[];
  source?: string;
};
export type RecordDefinition = { label: string; fields: RecordField[] };
export const recordDefinitions = {
  events: {
    label: "Events",
    fields: [
      {
        key: "name",
        label: "Event name",
        type: "text",
        required: true,
      },
      {
        key: "eventType",
        label: "Event type",
        type: "select",
        required: true,
        options: [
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
        ],
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["PLANNING", "DRAFT", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"],
      },
      {
        key: "startAt",
        label: "Start date",
        type: "date",
        required: true,
      },
      {
        key: "endAt",
        label: "End date",
        type: "date",
        required: false,
      },
      {
        key: "city",
        label: "City",
        type: "text",
        required: true,
      },
      {
        key: "venueName",
        label: "Venue",
        type: "text",
        required: false,
      },
      {
        key: "budget",
        label: "Budget (INR)",
        type: "money",
        required: false,
      },
      {
        key: "description",
        label: "Description",
        type: "textarea",
        required: false,
      },
    ],
  },
  vendors: {
    label: "Vendors",
    fields: [
      {
        key: "name",
        label: "Vendor name",
        type: "text",
        required: true,
      },
      {
        key: "category",
        label: "Category",
        type: "text",
        required: true,
      },
      {
        key: "contactName",
        label: "Contact name",
        type: "text",
        required: false,
      },
      {
        key: "email",
        label: "Email",
        type: "email",
        required: false,
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        required: false,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["LEAD", "APPROVED", "CONTRACTED", "PREFERRED", "INACTIVE"],
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  engagements: {
    label: "Event vendors",
    fields: [
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: true,
        source: "events",
      },
      {
        key: "vendorId",
        label: "Vendor",
        type: "link",
        required: true,
        source: "vendors",
      },
      {
        key: "serviceDescription",
        label: "Service",
        type: "text",
        required: false,
      },
      {
        key: "quoteAmount",
        label: "Quote (INR)",
        type: "money",
        required: false,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["PROPOSED", "CONFIRMED", "COMPLETED", "CANCELLED"],
      },
    ],
  },
  workshops: {
    label: "Workshops",
    fields: [
      {
        key: "name",
        label: "Workshop name",
        type: "text",
        required: true,
      },
      {
        key: "eventId",
        label: "Related event",
        type: "link",
        required: false,
        source: "events",
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["DRAFT", "OPEN", "CLOSED", "COMPLETED", "CANCELLED"],
      },
      {
        key: "startAt",
        label: "Start date / time",
        type: "datetime",
        required: true,
      },
      {
        key: "endAt",
        label: "End date / time",
        type: "datetime",
        required: false,
      },
      {
        key: "capacity",
        label: "Capacity",
        type: "number",
        required: false,
      },
      {
        key: "venueName",
        label: "Venue",
        type: "text",
        required: false,
      },
      {
        key: "city",
        label: "City",
        type: "text",
        required: false,
      },
      {
        key: "description",
        label: "Description",
        type: "textarea",
        required: false,
      },
    ],
  },
  registrations: {
    label: "Registrations",
    fields: [
      {
        key: "workshopId",
        label: "Workshop",
        type: "link",
        required: true,
        source: "workshops",
      },
      {
        key: "attendeeName",
        label: "Attendee name",
        type: "text",
        required: true,
      },
      {
        key: "email",
        label: "Email",
        type: "email",
        required: true,
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        required: false,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["REGISTERED", "ATTENDED", "CANCELLED"],
      },
    ],
  },
  expenses: {
    label: "Expenses",
    fields: [
      {
        key: "description",
        label: "Expense description",
        type: "text",
        required: true,
      },
      {
        key: "category",
        label: "Category",
        type: "text",
        required: true,
      },
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: false,
        source: "events",
      },
      {
        key: "vendorId",
        label: "Vendor",
        type: "link",
        required: false,
        source: "vendors",
      },
      {
        key: "amount",
        label: "Amount (INR)",
        type: "money",
        required: true,
      },
      {
        key: "expenseDate",
        label: "Expense date",
        type: "date",
        required: true,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"],
      },
    ],
  },
  workforce: {
    label: "People",
    fields: [
      {
        key: "displayName",
        label: "Full name",
        type: "text",
        required: true,
      },
      {
        key: "jobTitle",
        label: "Job title",
        type: "text",
        required: false,
      },
      {
        key: "department",
        label: "Department",
        type: "text",
        required: false,
      },
      {
        key: "email",
        label: "Email",
        type: "email",
        required: false,
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        required: false,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["ACTIVE", "INACTIVE", "ON_LEAVE"],
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  shifts: {
    label: "Shifts",
    fields: [
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: true,
        source: "events",
      },
      {
        key: "workforceMemberId",
        label: "Team member",
        type: "link",
        required: true,
        source: "workforce",
      },
      {
        key: "role",
        label: "Assignment role",
        type: "text",
        required: true,
      },
      {
        key: "startAt",
        label: "Start time",
        type: "datetime",
        required: true,
      },
      {
        key: "endAt",
        label: "End time",
        type: "datetime",
        required: true,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["SCHEDULED", "CHECKED_IN", "COMPLETED", "CANCELLED"],
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  sponsors: {
    label: "Sponsors",
    fields: [
      {
        key: "name",
        label: "Sponsor name",
        type: "text",
        required: true,
      },
      {
        key: "category",
        label: "Category",
        type: "text",
        required: false,
      },
      {
        key: "contactName",
        label: "Contact name",
        type: "text",
        required: false,
      },
      {
        key: "email",
        label: "Email",
        type: "email",
        required: false,
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        required: false,
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  sponsorships: {
    label: "Partnerships",
    fields: [
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: true,
        source: "events",
      },
      {
        key: "sponsorId",
        label: "Sponsor",
        type: "link",
        required: true,
        source: "sponsors",
      },
      {
        key: "packageName",
        label: "Package",
        type: "text",
        required: false,
      },
      {
        key: "amount",
        label: "Commitment (INR)",
        type: "money",
        required: false,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["PROPOSED", "CONFIRMED", "DELIVERED", "CANCELLED"],
      },
    ],
  },
  venues: {
    label: "Venues",
    fields: [
      {
        key: "name",
        label: "Venue name",
        type: "text",
        required: true,
      },
      {
        key: "city",
        label: "City",
        type: "text",
        required: true,
      },
      {
        key: "address",
        label: "Address",
        type: "text",
        required: false,
      },
      {
        key: "capacity",
        label: "Capacity",
        type: "number",
        required: false,
      },
      {
        key: "contactName",
        label: "Contact name",
        type: "text",
        required: false,
      },
      {
        key: "email",
        label: "Email",
        type: "email",
        required: false,
      },
      {
        key: "phone",
        label: "Phone",
        type: "text",
        required: false,
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  resources: {
    label: "Resources",
    fields: [
      {
        key: "name",
        label: "Resource name",
        type: "text",
        required: true,
      },
      {
        key: "category",
        label: "Category",
        type: "text",
        required: true,
      },
      {
        key: "venueId",
        label: "Venue",
        type: "link",
        required: false,
        source: "venues",
      },
      {
        key: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["AVAILABLE", "MAINTENANCE", "RETIRED"],
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  bookings: {
    label: "Bookings",
    fields: [
      {
        key: "resourceId",
        label: "Resource",
        type: "link",
        required: true,
        source: "resources",
      },
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: true,
        source: "events",
      },
      {
        key: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
      },
      {
        key: "startAt",
        label: "Start time",
        type: "datetime",
        required: true,
      },
      {
        key: "endAt",
        label: "End time",
        type: "datetime",
        required: true,
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["TENTATIVE", "CONFIRMED", "CANCELLED", "COMPLETED"],
      },
      {
        key: "notes",
        label: "Notes",
        type: "textarea",
        required: false,
      },
    ],
  },
  incidents: {
    label: "Operations incidents",
    fields: [
      {
        key: "title",
        label: "Incident or operation",
        type: "text",
        required: true,
      },
      {
        key: "eventId",
        label: "Event",
        type: "link",
        required: true,
        source: "events",
      },
      {
        key: "status",
        label: "Status",
        type: "select",
        required: true,
        options: ["OPEN", "IN_PROGRESS", "RESOLVED"],
      },
      {
        key: "priority",
        label: "Priority",
        type: "select",
        required: true,
        options: ["MEDIUM", "LOW", "HIGH", "URGENT"],
      },
      {
        key: "description",
        label: "Details",
        type: "textarea",
        required: false,
      },
    ],
  },
} satisfies Record<string, RecordDefinition>;
export type ResourceKey = keyof typeof recordDefinitions;
export const moduleResources: Record<string, ResourceKey[]> = {
  events: ["events"],
  vendors: ["vendors", "engagements"],
  workshops: ["workshops", "registrations"],
  finance: ["expenses"],
  workforce: ["workforce", "shifts"],
  sponsors: ["sponsors", "sponsorships"],
  venues: ["venues", "resources", "bookings"],
  "live-operations": ["incidents"],
};
export const resourceKeys = Object.keys(recordDefinitions) as ResourceKey[];
export type RecordRow = { id: string; values: Record<string, string> };
export const prettyStatus = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase());
export function csvCell(value: string) {
  const safe = /^(?:[\s]*[=+@-]|[\t\r\n])/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}
