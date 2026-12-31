// Read-only production smoke check. Never reads .env, credentials or user records.
const canonical = "https://utsav-alpha-one.vercel.app";
const base = new URL(process.argv[2] || canonical);
if (base.username || base.password || base.search || base.hash || base.pathname !== "/" ||
    !(base.protocol === "https:" || (base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname)))) {
  throw new Error("Use a clean HTTPS origin (or http://localhost), not a path or authenticated URL.");
}
const preview = process.argv.includes("--preview");
const paths = ["/", "/features", "/solutions", "/pricing", "/about", "/contact"];
const draftPaths = ["/privacy", "/terms", "/cookies"];
let failures = 0;
function check(label, ok) {
  console.log(`${ok ? "PASS" : "FAIL"} ${label}`);
  if (!ok) failures++;
}
async function get(path) {
  const response = await fetch(new URL(path, base), {
    redirect: "manual", signal: AbortSignal.timeout(20000),
    headers: { Accept: path.startsWith("/api/") ? "application/json" : "*/*" },
  });
  return { response, body: await response.text() };
}
const attr = (tag, key) => tag.match(new RegExp(`\\b${key}=["']([^"']*)["']`, "i"))?.[1] ?? "";
function tags(html, tag) { return html.match(new RegExp(`<${tag}\\b[^>]*>`, "gi")) ?? []; }
function meta(html, key) {
  return attr(tags(html, "meta").find((tag) => [attr(tag, "name"), attr(tag, "property")].includes(key)) ?? "", "content");
}
function canonicalUrl(html) {
  return attr(tags(html, "link").find((tag) => attr(tag,"rel") === "canonical") ?? "", "href");
}
function checkHeaders(path, response) {
  const h = response.headers;
  check(`${path}: nosniff`, h.get("x-content-type-options") === "nosniff");
  check(`${path}: clickjacking policy`, h.get("x-frame-options") === "DENY" && (h.get("content-security-policy") || "").includes("frame-ancestors 'none'"));
  check(`${path}: no shared cache`, (h.get("cache-control") || "").includes("no-store"));
}
async function run() {
  for (const path of paths) {
    const { response, body } = await get(path);
    check(`${path}: HTTP 200`, response.status === 200);
    check(`${path}: canonical`, canonicalUrl(body) === canonical + path);
    check(`${path}: SSR title and description`, /<title>[^<]+<\/title>/i.test(body) && !!meta(body,"description"));
    check(`${path}: social preview`, !!meta(body,"og:image") && !!meta(body,"twitter:card"));
    check(`${path}: indexing policy`, preview
      ? /noindex/i.test(response.headers.get("x-robots-tag") || "")
      : !/noindex/i.test((response.headers.get("x-robots-tag") || "") + meta(body,"robots")));
    if (path === "/") {
      checkHeaders(path, response);
      check("homepage: WebSite structured data", /application\/ld\+json/.test(body) && /"@type"\s*:\s*"WebSite"/.test(body));
      const tokenPresent = !!meta(body, "google-site-verification");
      console.log(`INFO Search Console tag: ${tokenPresent ? "present (ownership not verified by this script)" : "not configured (optional)"}`);
    }
  }
  const sitemap = await get("/sitemap.xml");
  const locs = [...sitemap.body.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  check("sitemap: six canonical marketing URLs", sitemap.response.ok && JSON.stringify(locs) === JSON.stringify(paths.map((p) => canonical + p)));
  const robots = await get("/robots.txt");
  check("robots: sitemap discoverable", robots.response.ok && robots.body.includes(canonical + "/sitemap.xml"));
  for (const path of [...draftPaths, "/login", "/signup", "/admin", "/app"]) {
    const { response, body } = await get(path);
    check(`${path}: non-indexable (or redirected)`, /noindex/i.test((response.headers.get("x-robots-tag") || "") + meta(body,"robots")) || [301,302,303,307,308].includes(response.status));
    if (path === "/admin") checkHeaders(path, response);
  }
  const { response: health, body: healthBody } = await get("/api/health");
  check("health: database connected", health.ok && JSON.parse(healthBody).status === "ok" && JSON.parse(healthBody).database === "connected");
  const { response: session, body: sessionBody } = await get("/api/auth/get-session");
  check("anonymous session: null", session.ok && JSON.parse(sessionBody) === null);
  checkHeaders("/api/auth/get-session",session);
  const missing = await get("/utsav-release-check-nonexistent");
  check("missing page: HTTP 404", missing.response.status === 404);
  check("missing page: noindex", /noindex/i.test(missing.response.headers.get("x-robots-tag") || ""));
}
try { await run(); } catch (error) {
  console.error("Release check could not finish:", error instanceof Error ? error.name : "Unknown error");
  failures++;
}
console.log(`\n${failures ? failures + " check(s) failed — inspect before release." : "Read-only release checks passed."}`);
process.exitCode = failures ? 1 : 0;
