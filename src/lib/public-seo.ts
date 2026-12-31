export const SITE_ORIGIN = "https://utsav-alpha-one.vercel.app";
export const PUBLIC_PAGES = {
  "/": [
    "Utsav | Event Management & Planning Workspace",
    "Plan events, manage tasks, vendors, teams, budgets and day-of operations in one connected event management workspace.",
  ],
  "/features": [
    "Event Management Software Features | Utsav",
    "Explore event planning, tasks, vendor coordination, finance, workforce, venues, documents and reporting in Utsav.",
  ],
  "/solutions": [
    "Event Operations for Conferences, Weddings & Festivals | Utsav",
    "Organize conferences, exhibitions, weddings and cultural events with shared plans, responsibilities and budgets.",
  ],
  "/pricing": [
    "Free Event Management Demo & Simulated Plans | Utsav",
    "Explore Utsav's academic demo and simulated Free, Team and Studio plans. No real payments or subscriptions.",
  ],
  "/about": [
    "About Utsav | From Vision to Celebration",
    "Meet Utsav, an India-inspired academic event operations project connecting planning, people and execution.",
  ],
  "/contact": [
    "Contact Utsav | Event Operations Enquiries",
    "Send a project enquiry about event management workflows using the Utsav contact form.",
  ],
  "/privacy": [
    "Privacy Information | Utsav",
    "Privacy information for the Utsav academic demonstration.",
  ],
  "/terms": ["Demo Terms | Utsav", "Usage information for the Utsav academic demonstration."],
  "/cookies": [
    "Cookie Information | Utsav",
    "Information about authentication cookies and optional aggregate traffic counts.",
  ],
} as const;
export type PublicPath = keyof typeof PUBLIC_PAGES;
export const PUBLIC_PATHS = Object.keys(PUBLIC_PAGES) as [PublicPath, ...PublicPath[]];
export const INDEXABLE_PATHS = [
  "/",
  "/features",
  "/solutions",
  "/pricing",
  "/about",
  "/contact",
] as const;
export function isPublicPath(path: string): path is PublicPath {
  return Object.hasOwn(PUBLIC_PAGES, path);
}
export function isIndexablePath(path: string) {
  return INDEXABLE_PATHS.some((allowed) => allowed === path);
}
export function verificationMeta(value: unknown) {
  return typeof value === "string" && /^[A-Za-z0-9_-]{10,200}$/.test(value)
    ? [{ name: "google-site-verification", content: value }]
    : [];
}
export function publicHead(path: PublicPath) {
  const [title, description] = PUBLIC_PAGES[path];
  const url = SITE_ORIGIN + path;
  const image = SITE_ORIGIN + "/utsav-conference.webp";
  return {
    links: [{ rel: "canonical", href: url }],
    meta: [
      { title },
      { name: "description", content: description },
      {
        name: "robots",
        content: isIndexablePath(path)
          ? "index, follow, max-image-preview:large"
          : "noindex, follow",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "Utsav" },
      { property: "og:locale", content: "en_IN" },
      { property: "og:url", content: url },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:image", content: image },
      { property: "og:image:alt", content: "Conference venue representing Utsav event operations" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "twitter:image", content: image },
      {
        name: "twitter:image:alt",
        content: "Conference venue representing Utsav event operations",
      },
      ...verificationMeta(import.meta.env["VITE_UTSAV_GOOGLE_SITE_VERIFICATION"]),
      ...(path === "/"
        ? [
            {
              "script:ld+json": {
                "@context": "https://schema.org",
                "@type": "WebSite",
                name: "Utsav",
                url: SITE_ORIGIN + "/",
                description,
              },
            },
          ]
        : []),
    ],
  };
}
