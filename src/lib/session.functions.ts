import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { revokeCurrentSession } from "@/lib/session.server";

// The project's server-function CSRF middleware protects this POST. No
// caller-provided session token, account ID, or redirect destination is used.
export const signOutCurrentSession = createServerFn({ method: "POST" }).handler(async () =>
  revokeCurrentSession(getRequestHeaders()),
);
