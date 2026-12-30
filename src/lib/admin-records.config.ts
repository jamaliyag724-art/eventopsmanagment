import { z } from "zod";
// Client-safe catalogue. It never contains credentials or arbitrary database identifiers.
export const adminRecordSections = [
  { key: "users", label: "Users" },
  { key: "organizations", label: "Organizations" },
  { key: "members", label: "Workspace memberships" },
  { key: "invitations", label: "Invitation status" },
  { key: "events", label: "Events" },
  { key: "tasks", label: "Planning & tasks" },
  { key: "vendors", label: "Vendors" },
  { key: "engagements", label: "Vendor engagements" },
  { key: "expenses", label: "Finance & expenses" },
  { key: "workforce", label: "Workforce" },
  { key: "shifts", label: "Shift assignments" },
  { key: "sponsors", label: "Sponsors" },
  { key: "sponsorships", label: "Sponsorships" },
  { key: "venues", label: "Venues" },
  { key: "resources", label: "Resources" },
  { key: "bookings", label: "Resource bookings" },
  { key: "workshops", label: "Workshops" },
  { key: "registrations", label: "Workshop registrations" },
  { key: "documents", label: "Documents (metadata)" },
  { key: "incidents", label: "Live operations incidents" },
  { key: "enquiries", label: "Contact enquiries" },
  { key: "payments", label: "Simulated payments" },
  { key: "audit", label: "Audit history" },
  { key: "traffic", label: "Public page views" },
] as const;
export type AdminRecordKey = (typeof adminRecordSections)[number]["key"];
export const adminRecordKeys = adminRecordSections.map((item) => item.key);
export type AdminRecordPage = {
  total: number;
  page: number;
  pageSize: number;
  columns: { key: string; label: string }[];
  rows: Record<string, string>[];
};

export const adminRecordsInput = z
  .object({
    resource: z.enum(adminRecordKeys),
    page: z.number().int().min(0).max(10000),
    search: z.string().trim().max(150),
  })
  .strict();
