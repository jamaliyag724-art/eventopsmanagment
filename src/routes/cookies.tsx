import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { LegalPage } from "@/components/eventops/legal-page";

export const Route = createFileRoute("/cookies")({
  head: () => publicHead("/cookies"),
  component: () => <LegalPage kind="cookies" />,
});
