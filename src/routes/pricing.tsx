import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { PricingPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/pricing")({
  head: () => publicHead("/pricing"),
  component: PricingPage,
});
