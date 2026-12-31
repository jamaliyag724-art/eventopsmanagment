import { z } from "zod";

export const rangeInput = z
  .object({ days: z.union([z.literal(7), z.literal(30), z.literal(90)]) })
  .strict();
export type TrendRange = z.infer<typeof rangeInput>["days"];
export const PAGE_SIZE = 25;
const page = z.number().int().min(0).max(10000);
const search = z.string().trim().max(150);
const id = z.string().min(1).max(160);
export const usersInput = z
  .object({
    page,
    search,
    status: z.enum(["all", "active", "suspended"]),
    role: z.enum(["all", "USER", "PLATFORM_ADMIN"]),
  })
  .strict();
export const membershipsInput = z.object({ userId: id, page }).strict();
export const editableRoles = ["member", "manager", "admin"] as const;
export const roleInput = z
  .object({
    membershipId: id,
    expectedRole: z.enum(editableRoles),
    role: z.enum(editableRoles),
  })
  .strict();
export const activityInput = z
  .object({
    page,
    search,
    kind: z.enum(["all", "platform", "workspace"]),
  })
  .strict();
export type UsersInput = z.infer<typeof usersInput>;
export type MembershipsInput = z.infer<typeof membershipsInput>;
export type RoleInput = z.infer<typeof roleInput>;
export type ActivityInput = z.infer<typeof activityInput>;

export const publicPaths = [
  "/",
  "/features",
  "/solutions",
  "/pricing",
  "/about",
  "/contact",
  "/privacy",
  "/terms",
  "/cookies",
] as const;

const DAY = 86400000;
export function dateRange(days: TrendRange, now = new Date()) {
  const end = new Date(now);
  end.setUTCHours(0, 0, 0, 0);
  end.setUTCDate(end.getUTCDate() + 1);
  const start = new Date(end.getTime() - days * DAY);
  const previousStart = new Date(start.getTime() - days * DAY);
  const keys = Array.from({ length: days }, (_, i) =>
    new Date(start.getTime() + i * DAY).toISOString().slice(0, 10),
  );
  return { start, end, previousStart, keys };
}
export function compareCounts(current: number, previous: number) {
  return previous > 0 ? Math.round(((current - previous) / previous) * 1000) / 10 : null;
}
export function exportCell(value: unknown) {
  const raw = String(value ?? "");
  // Protect text cells against spreadsheet formulas, including leading whitespace/control characters.
  const safe =
    /^[\s\u0000-\u001f\u007f\uFEFF]*[=+\-@＝＋－＠]/u.test(raw) || /^[\t\r\n]/.test(raw)
      ? "'" + raw
      : raw;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function formatCsv(rows: unknown[][]) {
  return "\uFEFF" + rows.map((row) => row.map(exportCell).join(",")).join("\r\n");
}
