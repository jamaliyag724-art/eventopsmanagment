import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { PublicContentPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/about")({
  head: () => publicHead("/about"),
  component: () => <PublicContentPage page="about" />,
});
