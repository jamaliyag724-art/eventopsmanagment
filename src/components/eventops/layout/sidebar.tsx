import type { Dispatch, SetStateAction } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  X,
  ChevronsUpDown,
  CircleHelp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { modules } from "../data";
import { authClient } from "@/lib/auth-client";
import type { CurrentUserContext } from "@/lib/auth.functions";
import { toast } from "sonner";
type Props = {
  module: string;
  admin: boolean;
  collapsed: boolean;
  setCollapsed: Dispatch<SetStateAction<boolean>>;
  mobileOpen: boolean;
  setMobileOpen: Dispatch<SetStateAction<boolean>>;
  user: CurrentUserContext;
};
export function Sidebar({
  module,
  admin,
  collapsed,
  setCollapsed,
  mobileOpen,
  setMobileOpen,
  user,
}: Props) {
  const router = useRouter(),
    qc = useQueryClient(),
    active = user.organizations.find((o) => o.id === user.activeOrganizationId);
  async function change(id: string) {
    try {
      const r = await authClient.organization.setActive({ organizationId: id });
      if (r.error) throw new Error(r.error.message);
      qc.clear();
      await router.invalidate();
      await router.navigate({ to: "/app" });
      setMobileOpen(false);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not switch workspace.");
    }
  }
  const managed = user.managedMode;
  const canManage = (user.organizationRole || "")
    .split(",")
    .some((r) => ["owner", "admin", "manager"].includes(r.trim()));
  const groups = managed
    ? [
        { label: "Client management", slugs: ["clients", "overview", "events"] },
        {
          label: "Event delivery",
          slugs: [
            "planning",
            "vendors",
            "venues",
            "workforce",
            "workshops",
            "sponsors",
            "live-operations",
          ],
        },
        {
          label: "Records & reporting",
          slugs: ["finance", "documents", "intelligence", "analytics", "settings"],
        },
      ]
    : [{ label: "", slugs: modules.map((m) => m.slug) }];
  return (
    <>
      {mobileOpen && (
        <button
          className="fixed inset-0 z-40 bg-black/30 md:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-all duration-200 ${collapsed ? "md:w-[76px]" : "md:w-[264px]"} w-[264px] ${mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div
          className={
            collapsed
              ? "flex h-[72px] items-center justify-between border-b px-1"
              : "flex h-[72px] items-center justify-between border-b px-4"
          }
        >
          <Link to="/" aria-label="Utsav home" className="flex min-w-0 items-center">
            <img
              src={collapsed ? "/utsav-hindi-favicon.svg" : "/utsav-horizontal-logo-navbar.svg"}
              alt="Utsav"
              className={collapsed ? "w-7" : "w-32"}
            />
          </Link>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            onClick={() => setCollapsed((v) => !v)}
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight /> : <ChevronLeft />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X />
          </Button>
        </div>
        {!collapsed && managed && (
          <div className="mx-3 mt-4 rounded-lg border bg-background p-3">
            <p className="font-medium text-sm">Utsav operations</p>
            <p className="text-xs text-muted-foreground">Internal team</p>
          </div>
        )}
        {!collapsed && !managed && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="mx-3 mt-4 flex items-center gap-2 rounded-lg border bg-background p-3 text-left">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">
                    {active?.name ?? "Select workspace"}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {active ? "Early access" : "No active workspace"}
                  </p>
                </div>
                <ChevronsUpDown className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-60">
              <DropdownMenuLabel>Your organizations</DropdownMenuLabel>
              {user.organizations.map((o) => (
                <DropdownMenuItem key={o.id} onClick={() => void change(o.id)}>
                  {o.name}
                  {o.id === active?.id ? " ✓" : ""}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/signup">Create a workspace</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <nav
          className="flex-1 overflow-y-auto px-3 py-5 space-y-1"
          aria-label="Workspace navigation"
        >
          {groups.map((group) => (
            <div key={group.label} className="space-y-1">
              {!collapsed && group.label && (
                <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
              )}
              {group.slugs
                .filter((s) => !managed || s !== "clients" || canManage)
                .map((s) => modules.find((m) => m.slug === s)!)
                .map(({ label, slug, icon: Icon }) => (
                  <Link
                    key={slug}
                    to="/app/$module"
                    params={{ module: slug }}
                    onClick={() => setMobileOpen(false)}
                    title={label}
                    className={`flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] ${module === slug && !admin ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground" : "hover:bg-sidebar-accent"}`}
                  >
                    <Icon className="h-[17px] w-[17px] shrink-0" />
                    {!collapsed && label}
                  </Link>
                ))}
            </div>
          ))}
          {user.platformRole === "PLATFORM_ADMIN" && (
            <Link
              to="/admin"
              className={`mt-4 flex h-10 items-center gap-3 rounded-lg px-3 text-[13px] ${admin ? "bg-sidebar-primary text-sidebar-primary-foreground" : "hover:bg-sidebar-accent"}`}
            >
              <ShieldCheck className="h-[17px] w-[17px] shrink-0" />
              {!collapsed && "Platform admin"}
            </Link>
          )}
        </nav>
        <div className="border-t p-3">
          <Link
            to="/contact"
            className="flex h-9 items-center gap-3 px-3 text-xs text-muted-foreground"
          >
            <CircleHelp className="h-4 w-4" />
            {!collapsed && "Help & support"}
          </Link>
        </div>
      </aside>
    </>
  );
}
