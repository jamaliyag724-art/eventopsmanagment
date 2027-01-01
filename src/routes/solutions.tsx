import { createFileRoute } from "@tanstack/react-router";
import { publicHead } from "@/lib/public-seo";
import { SolutionsPage } from "@/components/eventops/public-site";
import { parseEvent, workflows } from "@/components/eventops/event-workflows";

export const Route = createFileRoute("/solutions")({
  validateSearch: (raw: Record<string, unknown>): { event?: string } => {
    const event = parseEvent(raw["event"]);
    return event ? { event } : {};
  },
  head: () => publicHead("/solutions"),
  component: Solutions,
});
function Solutions() {
  const { event } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <SolutionsPage
      selected={Math.max(
        0,
        workflows.findIndex((w) => w.slug === event),
      )}
      pick={(index) =>
        void navigate({ search: { event: workflows[index]!.slug }, resetScroll: false })
      }
    />
  );
}
