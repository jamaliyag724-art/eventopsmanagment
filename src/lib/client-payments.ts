import { z } from "zod";
import { MAX_PAISE, requestIdSchema } from "./client-workflow";

export const paymentReference = z
  .string()
  .trim()
  .min(3)
  .max(100)
  .regex(/^[a-zA-Z0-9 ._/-]+$/)
  .transform((v) => v.toUpperCase());
export const paymentDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const date = new Date(v + "T00:00:00.000Z");
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === v;
  }, "Choose a valid date.");
const amount = z.number().int().min(1).max(MAX_PAISE);
export const paymentScheduleSchema = requestIdSchema
  .extend({
    installments: z
      .array(
        z
          .object({
            label: z.string().trim().min(2).max(60),
            amountPaise: amount,
            dueDate: paymentDate,
          })
          .strict(),
      )
      .min(1)
      .max(6),
  })
  .strict()
  .refine(
    (v) =>
      v.installments.every((item, i) => i === 0 || item.dueDate >= v.installments[i - 1]!.dueDate),
    "Due dates must be in order.",
  );
export const installmentIdSchema = requestIdSchema
  .extend({
    installmentId: z.string().trim().min(1).max(128),
  })
  .strict();
export const demoPaymentSchema = installmentIdSchema
  .extend({ acknowledgeSimulation: z.literal(true) })
  .strict();
export const verifiedPaymentSchema = installmentIdSchema
  .extend({
    method: z.enum(["UPI", "BANK_TRANSFER", "CASH"]),
    reference: paymentReference,
    acknowledgeVerified: z.literal(true),
  })
  .strict();
export type ScheduleInput = z.infer<typeof paymentScheduleSchema>;
export type InstallmentInput = z.infer<typeof installmentIdSchema>;
export type VerifyInput = z.infer<typeof verifiedPaymentSchema>;
export function paymentTotals<
  T extends { amountPaise: number; demoPaidAt: unknown; verifiedPaidAt: unknown },
>(rows: T[]) {
  return rows.reduce(
    (total, row) => ({
      scheduled: total.scheduled + row.amountPaise,
      simulated: total.simulated + (row.demoPaidAt ? row.amountPaise : 0),
      verified: total.verified + (row.verifiedPaidAt ? row.amountPaise : 0),
    }),
    { scheduled: 0, simulated: 0, verified: 0 },
  );
}
export function defaultInstallments(totalPaise: number) {
  // Integer paise; the last installment absorbs rounding. Tiny test quotes use one installment.
  const advance = Math.floor((totalPaise * 30) / 100),
    middle = Math.floor((totalPaise * 50) / 100);
  if (!advance || !middle || totalPaise - advance - middle <= 0)
    return [{ label: "Full amount", amountPaise: totalPaise }];
  return [
    { label: "Booking advance", amountPaise: advance },
    { label: "Pre-event payment", amountPaise: middle },
    { label: "Final settlement", amountPaise: totalPaise - advance - middle },
  ];
}
