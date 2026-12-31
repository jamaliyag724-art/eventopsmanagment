import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { PublicContentPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/features")({
  head: () => publicHead("/features"),
  component: () => <PublicContentPage page="features" />,
});
