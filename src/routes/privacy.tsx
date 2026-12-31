import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { LegalPage } from "@/components/eventops/legal-page";

export const Route = createFileRoute("/privacy")({
  head: () => publicHead("/privacy"),
  component: () => <LegalPage kind="privacy" />,
});
