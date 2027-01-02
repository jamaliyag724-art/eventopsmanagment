import { accessOptions } from "@/lib/access.functions";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/signup")({
  beforeLoad: async () => {
    if ((await accessOptions()).managedMode) throw redirect({ href: "/client?signup=1" });
  },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Create an Account | Utsav" },
      {
        name: "description",
        content: "Create an account to submit your event brief.",
      },
      { property: "og:title", content: "Create an Account | Utsav" },
      { property: "og:description", content: "Create an account to plan your event." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AuthPage signup />,
});
