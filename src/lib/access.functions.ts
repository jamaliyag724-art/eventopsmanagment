import { managedModeEnabled } from "./managed-access";
import { createServerFn } from "@tanstack/react-start";
import { providerFlags } from "./notifications.server";
export const accessOptions = createServerFn({ method: "GET" }).handler(async () => ({ ...providerFlags(), managedMode: managedModeEnabled() }));
