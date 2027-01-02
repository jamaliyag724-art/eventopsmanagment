import { getPrisma } from "./db";
import { managedModeEnabled, managedAgencySlug } from "./managed-access";
import { clientWorkflowEnabled } from "./client-workflow.server";
import {
  paymentTotals,
  type ScheduleInput,
  type InstallmentInput,
  type VerifyInput,
} from "./client-payments";
import type { Prisma } from "@/generated/prisma/client";

export const paymentOptions = () => {
  const enabled = managedModeEnabled() && !!managedAgencySlug() && clientWorkflowEnabled();
  return {
    demo: enabled && process.env["UTSAV_ENABLE_EVENT_PAYMENT_DEMO"] === "true",
    manual: enabled && process.env["UTSAV_ENABLE_MANUAL_EVENT_PAYMENTS"] === "true",
  };
};
type Actor =
  { side: "CUSTOMER"; userId: string } | { side: "AGENCY"; userId: string; organizationId: string };
type Agency = Extract<Actor, { side: "AGENCY" }>;
type Tx = Prisma.TransactionClient;
const select = {
  id: true,
  position: true,
  label: true,
  amountPaise: true,
  dueAt: true,
  demoPaidAt: true,
  verifiedPaidAt: true,
  verifiedMethod: true,
} as const;
async function scoped(tx: Tx, actor: Actor, requestId: string) {
  const flags = paymentOptions();
  if (!flags.demo && !flags.manual) throw new Error("Event payments are not enabled.");
  const r = await tx.clientRequest.findFirst({
    where: {
      id: requestId,
      status: "CONVERTED",
      organization: { slug: managedAgencySlug(), disabledAt: null },
      customer: { disabledAt: null },
      ...(actor.side === "AGENCY"
        ? { organizationId: actor.organizationId }
        : { customerId: actor.userId }),
    },
    select: {
      id: true,
      organizationId: true,
      title: true,
      event: { select: { status: true } },
      proposals: {
        where: { status: "APPROVED" },
        select: { totalPaise: true, version: true },
        take: 2,
      },
    },
  });
  if (!r?.event || r.proposals.length !== 1) throw new Error("Payment request not available.");
  return { ...r, event: r.event, quote: r.proposals[0]!, flags };
}
type Scope = Awaited<ReturnType<typeof scoped>>;
function where(r: Scope) {
  return { requestId: r.id, organizationId: r.organizationId };
}
async function serial<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  for (let i = 0; i < 6; i++) {
    try {
      return await getPrisma().$transaction(fn, { isolationLevel: "Serializable" });
    } catch (e) {
      if (!(e && typeof e === "object" && "code" in e && e.code === "P2034") || i === 5) throw e;
      await new Promise((resolve) => setTimeout(resolve, 25 * 2 ** i + Math.random() * 25));
    }
  }
  throw new Error("Payment record changed. Refresh and retry.");
}
async function ledger(tx: Tx, r: Scope) {
  const rows = await tx.clientPaymentInstallment.findMany({
    where: where(r),
    select,
    orderBy: { position: "asc" },
    take: 6,
  });
  const totals = paymentTotals(rows);
  return {
    title: r.title,
    quotePaise: r.quote.totalPaise,
    quoteVersion: r.quote.version,
    rows,
    totals,
    flags: r.flags,
    cancelled: r.event.status === "CANCELLED",
  };
}
async function audit(
  tx: Tx,
  r: Scope,
  actor: Actor,
  action: string,
  entityId: string,
  metadata: Prisma.InputJsonObject = {},
) {
  await tx.auditLog.create({
    data: {
      organizationId: r.organizationId,
      actorId: actor.userId,
      entityType: "ClientPaymentInstallment",
      entityId,
      action,
      metadata,
    },
  });
}
export async function readPaymentPlan(actor: Actor, requestId: string) {
  return getPrisma().$transaction(async (tx) => ledger(tx, await scoped(tx, actor, requestId)));
}
export async function createSchedule(agency: Agency, input: ScheduleInput) {
  return serial(async (tx) => {
    const r = await scoped(tx, agency, input.requestId);
    if (r.event.status === "CANCELLED") throw new Error("This event is cancelled.");
    if (await tx.clientPaymentInstallment.count({ where: where(r) }))
      throw new Error("Payment schedule already exists.");
    if (
      input.installments.reduce((total, row) => total + row.amountPaise, 0) !== r.quote.totalPaise
    )
      throw new Error("Installments must equal the approved quotation.");
    await tx.clientPaymentInstallment.createMany({
      data: input.installments.map((row, i) => ({
        ...where(r),
        position: i + 1,
        label: row.label,
        amountPaise: row.amountPaise,
        dueAt: new Date(row.dueDate + "T00:00:00.000Z"),
      })),
    });
    await audit(tx, r, agency, "client.payment.schedule.created", r.id, {
      count: input.installments.length,
      totalPaise: r.quote.totalPaise,
    });
    return ledger(tx, r);
  });
}
async function item(tx: Tx, r: Scope, id: string) {
  const row = await tx.clientPaymentInstallment.findFirst({ where: { ...where(r), id }, select });
  if (!row) throw new Error("Payment installment not available.");
  return row;
}
export async function readDemoCheckout(
  customer: Extract<Actor, { side: "CUSTOMER" }>,
  input: InstallmentInput,
) {
  return getPrisma().$transaction(async (tx) => {
    const r = await scoped(tx, customer, input.requestId);
    if (!r.flags.demo) throw new Error("Practice checkout is not enabled.");
    return {
      title: r.title,
      item: await item(tx, r, input.installmentId),
      cancelled: r.event.status === "CANCELLED",
    };
  });
}
export async function simulatePayment(
  customer: Extract<Actor, { side: "CUSTOMER" }>,
  input: InstallmentInput,
) {
  return serial(async (tx) => {
    const r = await scoped(tx, customer, input.requestId);
    if (!r.flags.demo) throw new Error("Practice checkout is not enabled.");
    const row = await item(tx, r, input.installmentId);
    if (row.demoPaidAt) return { title: r.title, item: row }; // Idempotent retry.
    if (r.event.status === "CANCELLED" || row.verifiedPaidAt)
      throw new Error("Practice checkout unavailable for this installment.");
    const changed = await tx.clientPaymentInstallment.updateMany({
      where: { ...where(r), id: row.id, demoPaidAt: null, verifiedPaidAt: null },
      data: { demoPaidAt: new Date() },
    });
    if (!changed.count) throw new Error("Installment changed. Refresh and retry.");
    await audit(tx, r, customer, "client.payment.demo.simulated", row.id, {
      amountPaise: row.amountPaise,
      simulation: true,
    });
    return { title: r.title, item: await item(tx, r, row.id) };
  });
}
export async function recordVerifiedPayment(agency: Agency, input: VerifyInput) {
  return serial(async (tx) => {
    const r = await scoped(tx, agency, input.requestId);
    if (!r.flags.manual) throw new Error("Manual payment verification is not enabled.");
    if (r.event.status === "CANCELLED") throw new Error("This event is cancelled.");
    const row = await item(tx, r, input.installmentId);
    if (row.verifiedPaidAt) throw new Error("Payment has already been recorded.");
    if (
      await tx.clientPaymentInstallment.findFirst({
        where: { organizationId: r.organizationId, verifiedRef: input.reference },
        select: { id: true },
      })
    )
      throw new Error("This payment reference has already been used.");
    const changed = await tx.clientPaymentInstallment.updateMany({
      where: { ...where(r), id: row.id, verifiedPaidAt: null },
      data: {
        verifiedPaidAt: new Date(),
        verifiedMethod: input.method,
        verifiedRef: input.reference,
      },
    });
    if (!changed.count) throw new Error("Payment has already been recorded.");
    await audit(tx, r, agency, "client.payment.manual.verified", row.id, {
      amountPaise: row.amountPaise,
      method: input.method,
      reference: input.reference,
    });
    return ledger(tx, r);
  });
}
