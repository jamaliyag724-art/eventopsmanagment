import { getAuth } from "@/lib/auth";
import { getPrisma } from "@/lib/db";

/**
 * The only session identifier used here is obtained from the signed request
 * cookie through Better Auth. The caller cannot supply a session or user ID.
 * Utsav stores sessions in PostgreSQL and disables the cookie session cache.
 */
export async function revokeCurrentSession(headers: Headers): Promise<{ success: true }> {
  const auth = getAuth();
  const lookup = {
    headers,
    query: { disableCookieCache: true, disableRefresh: true },
  };

  const current = await auth.api.getSession(lookup);

  if (current) {
    // Revoke the exact authenticated session in PostgreSQL. Better Auth's
    // sign-out endpoint can catch deletion failures and still return success,
    // so do not rely on that response alone.
    await getPrisma().session.deleteMany({
      where: { id: current.session.id, userId: current.user.id },
    });
  }

  // Delegate clearing signed session cookies (including secure prefixes and
  // related cookies) to Better Auth's TanStack cookie integration.
  await auth.api.signOut({ headers });

  // Verify the original signed cookie no longer resolves to an active session.
  // An error or a still-active session must never be reported as a success.
  const remaining = await auth.api.getSession(lookup);
  if (remaining) {
    throw new Error("Unable to terminate your session. Please try again.");
  }

  return { success: true };
}
