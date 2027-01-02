import { lifecycleEnabled } from "./client-lifecycle.server";
import { paymentOptions } from "./client-payments.server";
import { managedModeEnabled } from "./managed-access";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  requireAccount,
  requireTenantContext,
  requireOrganizationRole,
  OPERATOR_ROLES,
  ADMIN_ROLES,
} from "./tenant-context";
import {
  agencySlug,
  agencyListSchema,
  pageSchema,
  requestSchema,
  reviewSchema,
  quoteSchema,
  decisionSchema,
  requestIdSchema,
} from "./client-workflow";
import * as workflow from "./client-workflow.server";
import * as tracking from "./client-services.server";
import { communicationsEnabled } from "./client-communication.server";
import { servicePlanRequest, serviceUpdateSchema } from "./client-services";

async function agencyActor(admin = false) {
  const tenant = await requireTenantContext();
  requireOrganizationRole(tenant, admin ? ADMIN_ROLES : OPERATOR_ROLES);
  return tenant;
}
export const clientWorkflowOptions = createServerFn({ method: "GET" }).handler(() => ({
  enabled: workflow.clientWorkflowEnabled(),
  managedMode: managedModeEnabled(),
  serviceTracking: tracking.clientServicesEnabled(),
  communication: communicationsEnabled(),
  payments: paymentOptions(),
  lifecycle: lifecycleEnabled(),
}));
export const listClientRequests = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => agencyListSchema.parse(input))
  .handler(async ({ data }) =>
    workflow.agencyList(await agencyActor(), data.page, data.search, data.stage, data.requestId),
  );
export const changeClientIntake = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ enabled: z.boolean() }).parse(input))
  .handler(async ({ data }) => workflow.setIntake(await agencyActor(true), data.enabled));
export const listMyRequests = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    pageSchema.extend({ agency: z.union([agencySlug, z.literal("")]).default("") }).parse(input),
  )
  .handler(async ({ data }) =>
    workflow.customerList((await requireAccount()).user.id, data.page, data.agency),
  );
export const createClientRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestSchema.parse(input))
  .handler(async ({ data }) => workflow.submitRequest((await requireAccount()).user.id, data));
export const reviewClientRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => reviewSchema.parse(input))
  .handler(async ({ data }) => workflow.reviewRequest(await agencyActor(), data));
export const sendClientProposal = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => quoteSchema.parse(input))
  .handler(async ({ data }) => workflow.sendQuote(await agencyActor(), data));
export const decideClientProposal = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => decisionSchema.parse(input))
  .handler(async ({ data }) => workflow.respondToQuote((await requireAccount()).user.id, data));
export const convertClientRequest = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => requestIdSchema.parse(input))
  .handler(async ({ data }) => workflow.convertRequest(await agencyActor(), data.requestId));

export const getAgencyServicePlan = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => servicePlanRequest.parse(input))
  .handler(async ({ data }) => tracking.agencyServicePlan(await agencyActor(), data.requestId));
export const getMyServicePlan = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => servicePlanRequest.parse(input))
  .handler(async ({ data }) =>
    tracking.customerServicePlan((await requireAccount()).user.id, data.requestId),
  );
export const startClientServicePlan = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => servicePlanRequest.parse(input))
  .handler(async ({ data }) => tracking.initializeServicePlan(await agencyActor(), data.requestId));
export const saveClientService = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => serviceUpdateSchema.parse(input))
  .handler(async ({ data }) => tracking.updateServicePlan(await agencyActor(), data));
