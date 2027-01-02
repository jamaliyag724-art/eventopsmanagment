import { createServerFn } from "@tanstack/react-start";
import { staffChangeSchema, staffSearchSchema } from "./managed-access";
import * as managed from "./managed-access.server";
export const enterManagedWorkspace = createServerFn({ method: "POST" }).handler(() =>
  managed.activateManagedWorkspace(),
);
export const managedStaffList = createServerFn({ method: "GET" })
  .inputValidator((x: unknown) => staffSearchSchema.parse(x))
  .handler(({ data }) => managed.readManagedStaff(data));
export const saveManagedStaff = createServerFn({ method: "POST" })
  .inputValidator((x: unknown) => staffChangeSchema.parse(x))
  .handler(({ data }) => managed.changeManagedStaff(data));
