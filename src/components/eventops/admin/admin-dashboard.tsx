import { ManagedStaff } from "./managed-staff";
import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Building2,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  CreditCard,
  Database,
  Files,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Mail,
  Search,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import type { CurrentUserContext } from "@/lib/auth.functions";
import { signOutCurrentSession } from "@/lib/session.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RealAdmin, type AdminSection } from "./real-admin";
import { cn } from "@/lib/utils";

type DashboardSection = AdminSection | "Event management";
const groups: { label: string; items: { section: DashboardSection; icon: LucideIcon }[] }[] = [
  {
    label: "Platform",
    items: [
      { section: "Overview", icon: LayoutDashboard },
      { section: "Event management", icon: BriefcaseBusiness },
      { section: "Users", icon: Users },
      { section: "Organizations", icon: Building2 },
      { section: "All records", icon: Files },
      { section: "Documents", icon: HardDrive },
      { section: "Enquiries", icon: Mail },
    ],
  },
  {
    label: "Reporting",
    items: [
      { section: "Traffic", icon: ChartNoAxesCombined },
      { section: "Finance", icon: Wallet },
      { section: "Demo billing", icon: CreditCard },
    ],
  },
  { label: "System", items: [{ section: "Activity", icon: Activity }] },
];
const searchable: DashboardSection[] = [
  "Users",
  "Organizations",
  "All records",
  "Documents",
  "Enquiries",
  "Demo billing",
  "Activity",
];
export function AdminDashboard({ user }: { user: CurrentUserContext }) {
  const cache = useQueryClient();
  const [section, setSection] = useState<DashboardSection>("Overview");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);
  function navigate(next: DashboardSection) {
    setSection(next);
    setSearch("");
  }
  async function signOut() {
    if (leaving.current) return;
    leaving.current = true;
    setBusy(true);
    try {
      const result = await signOutCurrentSession();
      if (!result.success) throw new Error("Unable to sign out.");
      cache.clear();
      window.location.replace("/admin");
    } catch {
      toast.error("Could not sign out. Please try again.");
      leaving.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <aside className="hidden min-h-screen border-r bg-card lg:block">
        <div className="sticky top-0 flex max-h-screen min-h-0 flex-col px-3 py-5">
          <Link to="/" aria-label="Utsav home" className="ml-2 block">
            <img
              src="/utsav-horizontal-logo-navbar.svg"
              alt="Utsav"
              className="h-12 w-[155px] object-contain"
            />
          </Link>
          <div className="mx-2 mb-6 mt-5 flex items-center gap-2 rounded-lg border bg-secondary/50 p-3">
            <ShieldCheck className="h-5 w-5 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Administration</p>
              <p className="text-[11px] text-muted-foreground">Platform administrator</p>
            </div>
          </div>
          <nav
            aria-label="Administration navigation"
            className="space-y-6 overflow-y-auto px-1 pb-3"
          >
            {groups.map((group) => (
              <div key={group.label}>
                <p className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {group.label}
                </p>
                <div className="space-y-1">
                  {group.items
                    .filter((item) => !user.managedMode || item.section !== "Demo billing")
                    .map(({ section: name, icon: Icon }) => (
                      <button
                        type="button"
                        key={name}
                        aria-current={section === name ? "page" : undefined}
                        onClick={() => navigate(name)}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition-colors",
                          section === name
                            ? "bg-primary text-primary-foreground"
                            : "text-muted-foreground hover:bg-secondary hover:text-foreground",
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {name}
                      </button>
                    ))}
                </div>
              </div>
            ))}
          </nav>
          <div className="mt-5 flex items-center gap-2 border-t px-2 pt-4 text-xs text-muted-foreground">
            <Database className="h-4 w-4" />
            Utsav platform
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <Link to="/" className="lg:hidden" aria-label="Utsav home">
                <img
                  src="/utsav-horizontal-logo-navbar.svg"
                  alt="Utsav"
                  className="h-9 w-24 object-contain"
                />
              </Link>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                Administration /
              </span>
              <span className="truncate text-sm font-semibold">{section}</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 sm:flex">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                  {user.name.trim().slice(0, 2).toUpperCase()}
                </div>
                <span className="max-w-[160px] truncate text-sm font-medium">{user.name}</span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void signOut()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {busy ? "Signing out…" : "Sign out"}
              </Button>
            </div>
            <label className="flex w-full items-center gap-2 lg:hidden">
              <span className="sr-only">Administration section</span>
              <select
                aria-label="Administration section"
                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                value={section}
                onChange={(e) => navigate(e.target.value as DashboardSection)}
              >
                {groups
                  .flatMap((group) => group.items)
                  .filter((item) => !user.managedMode || item.section !== "Demo billing")
                  .map((item) => (
                    <option key={item.section}>{item.section}</option>
                  ))}
              </select>
            </label>
            {searchable.includes(section) && (
              <label className="relative w-full">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label={"Search " + section.toLowerCase()}
                  placeholder={"Search " + section.toLowerCase() + "…"}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9"
                  maxLength={150}
                />
              </label>
            )}
          </div>
        </header>
        <main className="i-admin mx-auto max-w-[1600px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {section === "Overview" && (
            <nav className="i-actions" aria-label="Admin shortcuts">
              <strong>Quick access</strong>
              {(["Event management", "Enquiries", "Documents", "Traffic", "Activity"] as const).map(
                (item) => (
                  <button key={item} onClick={() => navigate(item)}>
                    {item} ↗
                  </button>
                ),
              )}
            </nav>
          )}
          {section === "Event management" ? (
            <ManagedStaff userId={user.id} />
          ) : (
            <RealAdmin
              managedMode={!!user.managedMode}
              search={search}
              userId={user.id}
              section={section}
              navigate={navigate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
