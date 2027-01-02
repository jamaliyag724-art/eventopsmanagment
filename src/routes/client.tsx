import { createFileRoute } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth.functions";
import { clientWorkflowOptions } from "@/lib/client-workflow.functions";
import { agencySlug } from "@/lib/client-workflow";
import { ClientPortal } from "@/components/eventops/client-portal";

export const Route = createFileRoute("/client")({
  validateSearch: (search: Record<string, unknown>) => {
    const parsed = agencySlug.safeParse(search["agency"]);
    return { agency: parsed.success ? parsed.data : "" };
  },
  loaderDeps: ({ search }) => ({ agency: search.agency }),
  loader: async () => {
    const [user, options] = await Promise.all([getCurrentUser(), clientWorkflowOptions()]);
    return {
      user,
      enabled: options.enabled,
      serviceTracking: options.serviceTracking,
      communication: options.communication,
    };
  },
  head: () => ({
    meta: [
      { title: "Customer portal | Utsav" },
      { name: "robots", content: "noindex, nofollow" },
      { name: "description", content: "Private customer requests and proposals." },
    ],
  }),
  component: CustomerRoute,
});
function CustomerRoute() {
  const { user, enabled, serviceTracking, communication } = Route.useLoaderData();
  const { agency } = Route.useSearch();
  return (
    <ClientPortal
      user={user}
      enabled={enabled}
      serviceTracking={serviceTracking}
      communication={communication}
      agency={agency}
    />
  );
}
