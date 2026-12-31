import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  INDEXABLE_PATHS,
  PUBLIC_PATHS,
  SITE_ORIGIN,
  isPublicPath,
  publicHead,
  verificationMeta,
} from "@/lib/public-seo";
import { secureResponse, SECURITY_HEADERS } from "@/lib/response-security";
import {
  contactEnquirySchema,
  CONTACT_EMAIL_HOURLY_CAP,
  CONTACT_GLOBAL_HOURLY_CAP,
  TRAFFIC_PATH_DAILY_CAP,
} from "@/lib/public-guardrails";

describe("Public SEO", () => {
  it.each(PUBLIC_PATHS)("gives %s a canonical, title, and matching index policy", (path) => {
    const head = publicHead(path);
    expect(head.links).toEqual([{ rel: "canonical", href: SITE_ORIGIN + path }]);
    expect(head.meta.some((m) => "title" in m && !!m.title)).toBeTruthy();
    expect(head.meta.find((m) => "name" in m && m.name === "robots")?.content).toMatch(
      INDEXABLE_PATHS.some((p) => p === path) ? /^index,/ : /^noindex,/,
    );
  });
  it("lists only indexable canonical URLs in the static sitemap", () => {
    const xml = readFileSync("public/sitemap.xml", "utf8");
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(urls).toEqual(INDEXABLE_PATHS.map((path) => SITE_ORIGIN + path));
    expect(readFileSync("public/robots.txt", "utf8")).not.toMatch(
      /Disallow: \/(?:admin|app|login|signup)/,
    );
  });
  it("only accepts safe Search Console tokens", () => {
    expect(verificationMeta("token_valid_12345")).toEqual([
      { name: "google-site-verification", content: "token_valid_12345" },
    ]);
    for (const value of [undefined, "", "<meta>", "short", "a".repeat(201)])
      expect(verificationMeta(value)).toEqual([]);
  });
  it("rejects unexpected paths including inherited properties", () => {
    for (const path of ["/admin", "/app", "/api/health", "constructor"])
      expect(isPublicPath(path)).toBe(false);
  });
  it("has website structured data on the homepage only", () => {
    expect(publicHead("/").meta.some((m) => "script:ld+json" in m)).toBe(true);
    expect(publicHead("/about").meta.some((m) => "script:ld+json" in m)).toBe(false);
  });
});

describe("Response hardening", () => {
  it.each(["/admin", "/app", "/api/auth/get-session", "/privacy", "/unknown"])(
    "protects %s",
    (path) => {
      const response = secureResponse(
        new Request(SITE_ORIGIN + path),
        new Response("ok"),
        "production",
      );
      expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    },
  );
  it("does not block public production indexing", () => {
    const response = secureResponse(
      new Request(SITE_ORIGIN + "/"),
      new Response("ok"),
      "production",
    );
    expect(response.headers.has("x-robots-tag")).toBe(false);
    for (const [name, value] of Object.entries(SECURITY_HEADERS))
      expect(response.headers.get(name)).toBe(value);
  });
  it("blocks preview, errors and redirects from indexing while preserving location", () => {
    for (const [env, status] of [
      ["preview", 200],
      ["production", 500],
      ["production", 302],
    ] as const) {
      const r = secureResponse(
        new Request(SITE_ORIGIN + "/"),
        new Response(null, { status, headers: { location: "/login" } }),
        env,
      );
      expect(r.status).toBe(status);
      expect(r.headers.get("x-robots-tag")).toContain("noindex");
      expect(r.headers.get("location")).toBe("/login");
    }
  });
  it("preserves cookies, content type and response body", async () => {
    const headers = new Headers({ "Content-Type": "application/json" });
    headers.append("Set-Cookie", "first=1; HttpOnly");
    headers.append("Set-Cookie", "second=2; HttpOnly");
    const r = secureResponse(
      new Request(SITE_ORIGIN + "/api/auth/get-session"),
      new Response("null", { headers }),
    );
    expect(r.headers.getSetCookie()).toEqual(["first=1; HttpOnly", "second=2; HttpOnly"]);
    expect(r.headers.get("content-type")).toBe("application/json");
    expect(await r.text()).toBe("null");
  });
});

describe("Public abuse guardrails", () => {
  const valid = {
    name: "Sample User",
    email: " TEST@EXAMPLE.COM ",
    company: "",
    phone: "",
    message: "Test event enquiry.",
  };
  it("normalizes input and handles existing clients without honeypot", () => {
    expect(contactEnquirySchema.parse(valid)).toMatchObject({
      email: "test@example.com",
      website: "",
    });
  });
  it("rejects invalid email, oversized content and unexpected fields", () => {
    for (const input of [
      { ...valid, email: "bad" },
      { ...valid, message: "x".repeat(2001) },
      { ...valid, role: "PLATFORM_ADMIN" },
    ]) {
      expect(contactEnquirySchema.safeParse(input).success).toBe(false);
    }
  });
  it("keeps free demo quota limits bounded", () => {
    expect(CONTACT_EMAIL_HOURLY_CAP).toBe(3);
    expect(CONTACT_GLOBAL_HOURLY_CAP).toBe(40);
    expect(TRAFFIC_PATH_DAILY_CAP).toBe(5000);
  });
});
