import { createFileRoute, redirect } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth.functions";
import { AppShell } from "@/components/eventops/app-shell";

export const Route = createFileRoute("/app/")({
  beforeLoad: async () => {
    const user = await getCurrentUser();
    if (!user) throw redirect({ to: "/login" });
    if (user.managedMode && !user.activeOrganizationId) {
      if (user.platformRole === "PLATFORM_ADMIN") throw redirect({ to: "/admin" });
      if (user.organizations.length) throw redirect({ href: "/login?continue=1" });
      throw redirect({ to: "/client", search: { agency: "" } });
    }
    if (!user.activeOrganizationId) throw redirect({ to: "/signup" });
    if (
      user.managedMode &&
      (user.organizationRole || "")
        .split(",")
        .some((r) => ["owner", "admin", "manager"].includes(r.trim()))
    )
      throw redirect({ to: "/app/$module", params: { module: "clients" } });
    return { currentUser: user };
  },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Utsav Workspace | Overview" },
      {
        name: "description",
        content:
          "A clear operational view of events, budgets, tasks, and teams in the Utsav workspace.",
      },
      { property: "og:title", content: "Utsav Workspace | Overview" },
      {
        property: "og:description",
        content: "A clear operational view of events, budgets, tasks, and teams.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <AppShell user={Route.useRouteContext().currentUser} />,
});
