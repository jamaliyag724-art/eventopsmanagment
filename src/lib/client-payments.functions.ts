import { createServerFn } from "@tanstack/react-start";
import {
  requireAccount,
  requireTenantContext,
  requireOrganizationRole,
  OPERATOR_ROLES,
  ADMIN_ROLES,
} from "./tenant-context";
import { requestIdSchema } from "./client-workflow";
import {
  paymentScheduleSchema,
  installmentIdSchema,
  demoPaymentSchema,
  verifiedPaymentSchema,
} from "./client-payments";
import * as payments from "./client-payments.server";
const customer = async () => ({
  side: "CUSTOMER" as const,
  userId: (await requireAccount()).user.id,
});
const agency = async (admin = false) => {
  const t = await requireTenantContext();
  requireOrganizationRole(t, admin ? ADMIN_ROLES : OPERATOR_ROLES);
  return { side: "AGENCY" as const, ...t };
};
export const getCustomerPaymentPlan = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => requestIdSchema.strict().parse(x))
  .handler(async ({ data }) => payments.readPaymentPlan(await customer(), data.requestId));
export const getAgencyPaymentPlan = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => requestIdSchema.strict().parse(x))
  .handler(async ({ data }) => payments.readPaymentPlan(await agency(), data.requestId));
export const createPaymentSchedule = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => paymentScheduleSchema.parse(x))
  .handler(async ({ data }) => payments.createSchedule(await agency(), data));
export const getDemoCheckout = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => installmentIdSchema.parse(x))
  .handler(async ({ data }) => payments.readDemoCheckout(await customer(), data));
export const confirmDemoCheckout = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => demoPaymentSchema.parse(x))
  .handler(async ({ data }) => payments.simulatePayment(await customer(), data));
export const verifyManualPayment = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => verifiedPaymentSchema.parse(x))
  .handler(async ({ data }) => payments.recordVerifiedPayment(await agency(true), data));
