import { createFileRoute } from "@tanstack/react-router";
import { PublicContentPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/about")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://utsav-alpha-one.vercel.app/about" }],
    meta: [
      { property: "og:url", content: "https://utsav-alpha-one.vercel.app/about" },
      { property: "og:image", content: "https://utsav-alpha-one.vercel.app/utsav-conference.webp" },
      { title: "About Utsav | Made for Event People" },
      {
        name: "description",
        content:
          "Learn about Utsav and the belief that event operations deserve thoughtful, connected tools.",
      },
      { property: "og:title", content: "About Utsav | Made for Event People" },
      {
        property: "og:description",
        content: "Thoughtful tools for the teams behind remarkable events.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <PublicContentPage page="about" />,
});
