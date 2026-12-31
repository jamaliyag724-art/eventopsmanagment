import { createServerFn } from "@tanstack/react-start";
import {
  rangeInput,
  usersInput,
  membershipsInput,
  roleInput,
  activityInput,
} from "./admin-v2.config";

export const getAdminOverview = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminOverview } = await import("./admin-v2.server");
  return readAdminOverview();
});
export const getAdminTrends = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => rangeInput.parse(input))
  .handler(async ({ data }) => {
    const { readAdminTrends } = await import("./admin-v2.server");
    return readAdminTrends(data.days);
  });
export const getAdminFinance = createServerFn({ method: "GET" }).handler(async () => {
  const { readAdminFinance } = await import("./admin-v2.server");
  return readAdminFinance();
});
export const getAdminUsers = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => usersInput.parse(input))
  .handler(async ({ data }) => {
    const { readAdminUsers } = await import("./admin-v2.server");
    return readAdminUsers(data);
  });
export const getAdminMemberships = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => membershipsInput.parse(input))
  .handler(async ({ data }) => {
    const { readAdminMemberships } = await import("./admin-v2.server");
    return readAdminMemberships(data);
  });
export const setAdminMembershipRole = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => roleInput.parse(input))
  .handler(async ({ data }) => {
    const { changeAdminMembershipRole } = await import("./admin-v2.server");
    return changeAdminMembershipRole(data);
  });
export const getAdminActivity = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => activityInput.parse(input))
  .handler(async ({ data }) => {
    const { readAdminActivity } = await import("./admin-v2.server");
    return readAdminActivity(data);
  });
