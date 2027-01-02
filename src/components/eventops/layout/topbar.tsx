import { discardBudget } from "@/lib/budget-draft";
import type { Dispatch, SetStateAction } from "react";
import { ChevronDown, ChevronRight, Bell, Menu, Search } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { CurrentUserContext } from "@/lib/auth.functions";
import { listActivity } from "@/lib/project.functions";
import { signOutCurrentSession } from "@/lib/session.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

type TopbarProps = {
  title: string;
  hideSearch?: boolean;
  user: CurrentUserContext;
  search: string;
  setSearch: Dispatch<SetStateAction<string>>;
  setMobileOpen: Dispatch<SetStateAction<boolean>>;
  notificationsOpen: boolean;
  setNotificationsOpen: Dispatch<SetStateAction<boolean>>;
};

export function Topbar({
  title,
  hideSearch = false,
  user,
  search,
  setSearch,
  setMobileOpen,
  notificationsOpen,
  setNotificationsOpen,
}: TopbarProps) {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const activity = useQuery({
    queryKey: ["tenant", user.activeOrganizationId, user.id, "activity"],
    queryFn: () => listActivity(),
    enabled: notificationsOpen && !!user.activeOrganizationId,
  });
  const displayName = user.name || user.email;
  const initials =
    displayName
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "U";

  async function handleSignOut() {
    try {
      const result = await signOutCurrentSession();
      if (!result.success) throw new Error("Unable to sign out.");
      discardBudget();
      cache.clear();
      window.location.replace("/login");
    } catch {
      toast.error("Could not sign out. Please try again.");
    }
  }

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </Button>

          <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
            <span>Workspace</span>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="font-medium text-foreground">{title}</span>
          </div>

          <div className="sm:hidden truncate text-sm font-semibold">{title}</div>
        </div>

        <div className="flex items-center gap-2 md:gap-3">
          {!hideSearch && (
            <>
              <label className="relative hidden w-[min(32vw,270px)] md:block">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search workspace"
                  aria-label="Search workspace"
                  className="h-9 pl-9 pr-12 text-xs"
                />
              </label>

              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                aria-label="Search"
                onClick={() => {
                  document.getElementById("mobile-search")?.focus();
                }}
              >
                <Search className="h-4 w-4" />
              </Button>
            </>
          )}
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() => setNotificationsOpen((v) => !v)}
              className="relative"
            >
              <Bell className="h-[17px] w-[17px]" />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary" />
            </Button>

            {notificationsOpen && (
              <div className="absolute right-0 top-11 z-50 w-[min(340px,calc(100vw-32px))] rounded-md border border-border bg-popover p-4 shadow-lg">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Notifications</h3>
                  <button
                    className="text-xs text-muted-foreground"
                    onClick={() => setNotificationsOpen(false)}
                  >
                    Close
                  </button>
                </div>

                <div className="mt-4 space-y-3 text-xs max-h-80 overflow-auto">
                  {activity.isFetching
                    ? "Loading…"
                    : activity.isError
                      ? "Could not load activity."
                      : activity.data?.length
                        ? activity.data.map((r) => (
                            <p key={r.id} className="border-b pb-2">
                              <b>{r.action.replaceAll(".", " ")}</b>
                              <span className="block text-muted-foreground">
                                {r.actor?.name ?? "Workspace"} ·{" "}
                                {new Date(r.createdAt).toLocaleString("en-IN")}
                              </span>
                            </p>
                          ))
                        : "No recent activity."}
                </div>
              </div>
            )}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" className="h-9 gap-2 px-1.5">
                <span className="grid h-7 w-7 place-items-center rounded-full bg-secondary text-[10px] font-semibold">
                  {initials}
                </span>
                <span className="hidden text-xs font-medium lg:block">{displayName}</span>
                <ChevronDown className="hidden h-3.5 w-3.5 text-muted-foreground lg:block" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>{displayName}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={() =>
                  void navigate({ to: "/app/$module", params: { module: "settings" } })
                }
              >
                My profile
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() =>
                  void navigate({ to: "/app/$module", params: { module: "settings" } })
                }
              >
                Preferences
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => void handleSignOut()}>Sign out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {!hideSearch && (
        <Input
          id="mobile-search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search workspace"
          aria-label="Search workspace"
          className="m-4 w-[calc(100%-2rem)] md:hidden"
        />
      )}
    </>
  );
}
