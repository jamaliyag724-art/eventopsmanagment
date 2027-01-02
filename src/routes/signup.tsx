import { accessOptions } from "@/lib/access.functions";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { AuthPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/signup")({
  beforeLoad: async () => { if ((await accessOptions()).managedMode) throw redirect({ href: "/client?signup=1" }); },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Create a Workspace | Utsav" },
      {
        name: "description",
        content: "Start exploring a sample Utsav workspace for your event team.",
      },
      { property: "og:title", content: "Create a Workspace | Utsav" },
      { property: "og:description", content: "Create a sample Utsav workspace experience." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AuthPage signup />,
});
