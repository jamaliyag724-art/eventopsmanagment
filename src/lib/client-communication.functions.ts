import { createServerFn } from "@tanstack/react-start";
import {
  requireAccount,
  requireTenantContext,
  requireOrganizationRole,
  OPERATOR_ROLES,
} from "./tenant-context";
import { inboxSchema, threadSchema, messageSchema, markReadSchema } from "./client-communication";
import * as communication from "./client-communication.server";

async function customer(): Promise<communication.CommunicationActor> {
  return { side: "CUSTOMER", userId: (await requireAccount()).user.id };
}
async function agency(): Promise<communication.CommunicationActor> {
  const tenant = await requireTenantContext();
  requireOrganizationRole(tenant, OPERATOR_ROLES);
  return { side: "AGENCY", userId: tenant.userId, organizationId: tenant.organizationId };
}
export const customerInbox = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inboxSchema.parse(input))
  .handler(async ({ data }) => communication.listClientInbox(await customer(), data));
export const agencyInbox = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => inboxSchema.parse(input))
  .handler(async ({ data }) => communication.listClientInbox(await agency(), data));
export const customerThread = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => threadSchema.parse(input))
  .handler(async ({ data }) => communication.listClientThread(await customer(), data));
export const agencyThread = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => threadSchema.parse(input))
  .handler(async ({ data }) => communication.listClientThread(await agency(), data));
export const customerSendMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => messageSchema.parse(input))
  .handler(async ({ data }) => communication.sendClientMessage(await customer(), data));
export const agencySendMessage = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => messageSchema.parse(input))
  .handler(async ({ data }) => communication.sendClientMessage(await agency(), data));
export const customerMarkRead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => markReadSchema.parse(input))
  .handler(async ({ data }) =>
    communication.markClientActivityRead(await customer(), data.activityIds),
  );
export const agencyMarkRead = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => markReadSchema.parse(input))
  .handler(async ({ data }) =>
    communication.markClientActivityRead(await agency(), data.activityIds),
  );
export const customerReminders = createServerFn({ method: "GET" }).handler(async () =>
  communication.clientReminders(await customer()),
);
export const agencyReminders = createServerFn({ method: "GET" }).handler(async () =>
  communication.clientReminders(await agency()),
);
