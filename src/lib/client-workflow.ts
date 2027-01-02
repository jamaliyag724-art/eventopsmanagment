import { z } from "zod";
import { requestStages } from "./client-journey";

export const SERVICE_OPTIONS = [
  "Venue",
  "Catering",
  "Photography & videography",
  "Decor & lighting",
  "DJ & entertainment",
  "Sound & stage",
  "Guest transport",
  "Event staffing",
] as const;
export const EVENT_TYPES = [
  "Wedding",
  "Birthday",
  "Corporate event",
  "Conference",
  "Festival",
  "Concert",
  "College event",
  "Other",
] as const;
export const MAX_PAISE = 1_000_000_000; // ₹1 crore; exact integer arithmetic
export const PAGE_SIZE = 20;
const money = z.number().int().min(1).max(MAX_PAISE);
const id = z.string().trim().min(1).max(128);
const optionalText = (max: number) => z.string().trim().max(max).default("");
export const agencySlug = z
  .string()
  .trim()
  .min(1)
  .max(150)
  .regex(/^[a-zA-Z0-9-]+$/);
export const requestSchema = z
  .object({
    agency: z.union([agencySlug, z.literal("")]).default(""),
    title: z.string().trim().min(2).max(160),
    eventType: z.enum(EVENT_TYPES),
    startAt: z.string().datetime({ offset: true }),
    endAt: z.string().datetime({ offset: true }),
    city: z.string().trim().min(2).max(100),
    venueName: optionalText(180),
    guestCount: z.number().int().min(1).max(100_000),
    budgetPaise: money,
    services: z.array(z.enum(SERVICE_OPTIONS)).min(1).max(SERVICE_OPTIONS.length),
    notes: optionalText(3000),
    phone: z
      .string()
      .trim()
      .max(25)
      .regex(/^(?:\+?[0-9][0-9 ()-]{6,24})?$/)
      .default(""),
  })
  .refine((v) => new Date(v.endAt) > new Date(v.startAt), { message: "End must be after start." })
  .refine((v) => new Set(v.services).size === v.services.length, {
    message: "Select each service once.",
  });
export const pageSchema = z.object({ page: z.number().int().min(0).max(10000).default(0) });
export const agencyListSchema = pageSchema.extend({
  requestId: id.optional(),
  search: z.string().trim().max(150).default(""),
  stage: z.enum(requestStages).default("ALL"),
});
export const requestIdSchema = z.object({ requestId: id });
export const reviewSchema = requestIdSchema
  .extend({ action: z.enum(["review", "decline"]), note: optionalText(1000) })
  .refine((v) => v.action !== "decline" || v.note.length >= 3, {
    message: "Explain why the request is declined.",
  });
export const quoteSchema = requestIdSchema
  .extend({
    lines: z
      .array(z.object({ label: z.string().trim().min(2).max(160), amountPaise: money }))
      .min(1)
      .max(30),
    notes: z.string().trim().min(3).max(3000),
    validUntil: z.string().datetime({ offset: true }),
  })
  .refine((v) => sumQuote(v.lines) <= MAX_PAISE, {
    message: "Proposal exceeds the permitted maximum.",
  });
export const decisionSchema = requestIdSchema
  .extend({
    proposalId: id,
    decision: z.enum(["approve", "revise"]),
    note: optionalText(1000),
    acceptOverBudget: z.boolean().default(false),
  })
  .refine((v) => v.decision !== "revise" || v.note.length >= 3, {
    message: "Explain the requested changes.",
  });

export type RequestInput = z.infer<typeof requestSchema>;
export type QuoteInput = z.infer<typeof quoteSchema>;
export type DecisionInput = z.infer<typeof decisionSchema>;
export type ReviewInput = z.infer<typeof reviewSchema>;
export type QuoteLine = { label: string; amountPaise: number };
export function parseRupees(value: string): number {
  const cleaned = value.trim().replace(/,/g, "");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(cleaned))
    throw new Error("Enter a valid INR amount, up to two decimal places.");
  const [rupees, fraction = ""] = cleaned.split(".");
  return money.parse(Number(rupees) * 100 + Number(fraction.padEnd(2, "0")));
}
export function formatMoney(paise: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}
export function sumQuote(lines: QuoteLine[]): number {
  return lines.reduce((total, line) => total + line.amountPaise, 0);
}
export function indiaDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Choose a date and time.");
  const date = new Date(value + ":00+05:30");
  if (!Number.isFinite(date.valueOf())) throw new Error("Invalid date.");
  return date.toISOString();
}
export function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}
export function canQuote(status: string) {
  return ["IN_REVIEW", "REVISION_REQUESTED", "PROPOSAL_SENT"].includes(status);
}
export function canDecline(status: string) {
  return ["SUBMITTED", "IN_REVIEW", "REVISION_REQUESTED", "PROPOSAL_SENT"].includes(status);
}
export function workflowLabel(status: string) {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (s) => s.toUpperCase());
}
