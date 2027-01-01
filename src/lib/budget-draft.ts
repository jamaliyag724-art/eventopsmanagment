import { z } from "zod";
export const eventKinds = [
  "Festival",
  "Wedding",
  "Conference",
  "Concert",
  "Campus fest",
  "Other",
] as const;
const key = "utsav-budget-v5";
const schema = z.object({
  at: z.number().int(),
  total: z.number().int().min(1).max(999999999),
  city: z.string().max(100),
  eventType: z.enum(eventKinds),
  guests: z.number().int().min(1).max(999999),
  parts: z
    .array(z.number().int().min(0).max(100))
    .length(6)
    .refine((a) => a.reduce((sum, n) => sum + n, 0) <= 100),
});
type Draft = z.infer<typeof schema>;
export function discardBudget() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* private browsing */
  }
}
export function storeBudget(value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) return false;
  try {
    sessionStorage.setItem(key, JSON.stringify(result.data));
    return true;
  } catch {
    return false;
  }
}
export function readBudget(): Draft | null {
  try {
    const saved = schema.parse(JSON.parse(sessionStorage.getItem(key) ?? "null"));
    const age = Date.now() - saved.at;
    if (age >= 0 && age < 1800000) return saved;
  } catch {
    /* no usable draft */
  }
  discardBudget();
  return null;
}
// Round cumulative boundaries so every rupee survives the handoff to the event.
export function allocateBudget(total: number, parts: number[]) {
  let used = 0;
  const rows = parts.map((percent) => {
    const start = used;
    used += percent;
    return {
      start,
      end: used,
      amount: Math.round((total * used) / 100) - Math.round((total * start) / 100),
    };
  });
  return { rows, used, remaining: total - Math.round((total * used) / 100) };
}

export function budgetNotes(draft: Draft) {
  const labels = ["Venue", "Catering", "Decor", "Photography", "Entertainment", "Travel"];
  const { rows, used, remaining } = allocateBudget(draft.total, draft.parts);
  const amount = (value: number) => "₹" + value.toLocaleString("en-IN");
  return [
    draft.guests.toLocaleString("en-IN") + " guests",
    ...rows.map(
      ({ amount: value }, i) => labels[i] + " " + draft.parts[i] + "% (" + amount(value) + ")",
    ),
    "Unallocated " + (100 - used) + "% (" + amount(remaining) + ")",
  ].join(" · ");
}
