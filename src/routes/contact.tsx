import { createFileRoute } from "@tanstack/react-router";
import { ContactPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/contact")({
  head: () => ({
    links: [{ rel: "canonical", href: "https://utsav-alpha-one.vercel.app/contact" }],
    meta: [
      { property: "og:url", content: "https://utsav-alpha-one.vercel.app/contact" },
      { property: "og:image", content: "https://utsav-alpha-one.vercel.app/utsav-conference.webp" },
      { title: "Contact Utsav | Let's Talk Events" },
      {
        name: "description",
        content: "Tell the Utsav team about your organization and the events you coordinate.",
      },
      { property: "og:title", content: "Contact Utsav | Let's Talk Events" },
      { property: "og:description", content: "Start a conversation about your event operations." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ContactPage,
});
