import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth.functions";
import { AppShell } from "@/components/eventops/app-shell";

export const Route = createFileRoute("/app/")({
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/login" });
    const organizationId = user.activeOrganizationId;
    if (!organizationId) throw redirect({ to: "/signup" });
    return { currentUser: user, organizationId };
  },
  head: () => ({
    meta: [
      { title: "Utsav Workspace | Overview" },
      { name: "description", content: "A clear operational view of events, budgets, tasks, and teams in the Utsav workspace." },
      { property: "og:title", content: "Utsav Workspace | Overview" },
      { property: "og:description", content: "A clear operational view of events, budgets, tasks, and teams." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AppIndexRoute,
});

function AppIndexRoute() {
  const { currentUser, organizationId } = Route.useRouteContext();
  return <AppShell currentUser={currentUser} organizationId={organizationId} />;
}