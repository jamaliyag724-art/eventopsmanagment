import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { getCurrentUser } from "@/lib/auth.functions";
import { AdminSignIn } from "@/components/eventops/admin/admin-sign-in";
import { Skeleton } from "@/components/ui/skeleton";

const AdminDashboard = lazy(() =>
  import("@/components/eventops/admin/admin-dashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);

export const Route = createFileRoute("/admin")({
  // Return no administrative identity to anonymous or ordinary workspace users.
  // Every admin server function separately enforces requirePlatformAdmin().
  beforeLoad: async () => {
    const user = await getCurrentUser();
    return { administrator: user?.platformRole === "PLATFORM_ADMIN" ? user : null };
  },
  head: () => ({
    meta: [
      { name: "robots", content: "noindex, nofollow" },
      { title: "Utsav | Platform Administration" },
      { name: "description", content: "Restricted Utsav administration workspace." },
    ],
  }),
  component: AdminRoute,
});

function AdminRoute() {
  const { administrator } = Route.useRouteContext();
  if (!administrator) return <AdminSignIn />;
  return (
    <Suspense
      fallback={
        <div
          className="mx-auto max-w-6xl space-y-4 p-8"
          role="status"
          aria-label="Loading administration"
        >
          <Skeleton className="h-12 w-60" />
          <Skeleton className="h-48 w-full" />
        </div>
      }
    >
      <AdminDashboard key={administrator.id} user={administrator} />
    </Suspense>
  );
}
