import { createServerFn } from "@tanstack/react-start";
import { requireTenantContext, requireOrganizationRole, OPERATOR_ROLES } from "./tenant-context";
import { requestIdSchema } from "./client-workflow";
import { lifecycleActionSchema } from "./client-lifecycle";
import { readLifecycle, advanceLifecycle } from "./client-lifecycle.server";

async function actor() {
  const tenant = await requireTenantContext();
  requireOrganizationRole(tenant, OPERATOR_ROLES);
  return tenant;
}
export const getEventLifecycle = createServerFn({ method: "GET" })
  .inputValidator((data: unknown) => requestIdSchema.parse(data))
  .handler(async ({ data }) => readLifecycle(await actor(), data.requestId));
export const saveEventLifecycle = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => lifecycleActionSchema.parse(data))
  .handler(async ({ data }) => advanceLifecycle(await actor(), data));
