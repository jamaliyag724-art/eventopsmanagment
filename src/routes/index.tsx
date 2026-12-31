import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";

import { PublicHome } from "@/components/eventops/public-site";

export const Route = createFileRoute("/")({
  head: () => publicHead("/"),
  component: PublicHome,
});
