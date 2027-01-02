import { createFileRoute } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth.functions";
import { clientWorkflowOptions } from "@/lib/client-workflow.functions";
import { agencySlug } from "@/lib/client-workflow";
import { checkoutTarget } from "@/components/eventops/client-payments";
import { ClientPortal } from "@/components/eventops/client-portal";

export const Route = createFileRoute("/client")({
  validateSearch: (search: Record<string, unknown>) => {
    const parsed = agencySlug.safeParse(search["agency"]);
    const demo = checkoutTarget(search);
    return {
      ...(demo ? { checkoutRequest: demo.requestId, checkoutInstallment: demo.installmentId } : {}),
      agency: parsed.success ? parsed.data : "",
      ...(search["signup"] === "1" || search["signup"] === 1 || search["signup"] === true
        ? { signup: true }
        : {}),
    };
  },
  loaderDeps: ({ search }) => ({ agency: search.agency }),
  loader: async () => {
    const [user, options] = await Promise.all([getCurrentUser(), clientWorkflowOptions()]);
    return {
      user,
      enabled: options.enabled,
      serviceTracking: options.serviceTracking,
      communication: options.communication,
      managedMode: options.managedMode,
      payments: options.payments,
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
  const { user, enabled, serviceTracking, communication, managedMode, payments } =
    Route.useLoaderData();
  const search = Route.useSearch();
  const { agency, signup } = search;
  return (
    <ClientPortal
      user={user}
      enabled={enabled}
      serviceTracking={serviceTracking}
      communication={communication}
      agency={agency}
      managedMode={managedMode}
      initialSignup={!!signup}
      payments={payments}
      {...(checkoutTarget(search) ? { demoTarget: checkoutTarget(search)! } : {})}
    />
  );
}
