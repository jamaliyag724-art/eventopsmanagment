import { isIndexablePath } from "./public-seo";

export const SECURITY_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy":
    "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
  "X-XSS-Protection": "0",
} as const;

// Dynamic responses can include sessions, tenant data or server-function payloads.
// Preserve original response headers including Set-Cookie and redirects.
export function secureResponse(request: Request, response: Response, deploymentEnv?: string) {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) headers.set(key, value);
  headers.set("Cache-Control", "private, no-store");
  const url = new URL(request.url);
  if (
    deploymentEnv === "preview" ||
    deploymentEnv === "development" ||
    response.status !== 200 ||
    !isIndexablePath(url.pathname)
  ) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Referrer-Policy", "no-referrer");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
