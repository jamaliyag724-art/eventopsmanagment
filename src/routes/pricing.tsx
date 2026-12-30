import { createFileRoute } from "@tanstack/react-router";
import { PricingPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/pricing")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://utsav-alpha-one.vercel.app/pricing" }],
    meta: [
      { property: "og:url", content: "https://utsav-alpha-one.vercel.app/pricing" },
      { property: "og:image", content: "https://utsav-alpha-one.vercel.app/utsav-conference.webp" },
      { title: "Pricing Plans for Event Teams | Utsav" },
      {
        name: "description",
        content:
          "Explore clear Utsav plans for teams coordinating professional events. Sample pricing shown for demonstration.",
      },
      { property: "og:title", content: "Pricing Plans for Event Teams | Utsav" },
      { property: "og:description", content: "Clear plans for teams of every shape and stage." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PricingPage,
});
