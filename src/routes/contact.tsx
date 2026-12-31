import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { ContactPage } from "@/components/eventops/public-site";

export const Route = createFileRoute("/contact")({
  head: () => publicHead("/contact"),
  component: ContactPage,
});
