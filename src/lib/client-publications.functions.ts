import { createServerFn } from "@tanstack/react-start";
import {
  requireAccount,
  requireTenantContext,
  requireOrganizationRole,
  OPERATOR_ROLES,
} from "./tenant-context";
import {
  publicationActionSchema,
  publicationRequestSchema,
  publicationSchema,
} from "./client-publications";
import * as reports from "./client-publications.server";
const customer = async () => ({
  side: "CUSTOMER" as const,
  userId: (await requireAccount()).user.id,
});
const agency = async () => {
  const t = await requireTenantContext();
  requireOrganizationRole(t, OPERATOR_ROLES);
  return { side: "AGENCY" as const, ...t };
};
export const customerPublications = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => publicationRequestSchema.parse(x))
  .handler(async ({ data }) => reports.readPublications(await customer(), data.requestId));
export const agencyPublications = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => publicationRequestSchema.parse(x))
  .handler(async ({ data }) => reports.readPublications(await agency(), data.requestId));
export const publishClientReport = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => publicationSchema.parse(x))
  .handler(async ({ data }) => reports.publishReport(await agency(), data));
export const withdrawClientPublication = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => publicationActionSchema.parse(x))
  .handler(async ({ data }) =>
    reports.withdrawPublication(await agency(), data.requestId, data.publicationId),
  );
export const downloadClientPublication = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => publicationActionSchema.parse(x))
  .handler(async ({ data }) =>
    reports.downloadPublication(await customer(), data.requestId, data.publicationId),
  );
