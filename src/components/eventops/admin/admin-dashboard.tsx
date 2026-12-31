import { useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut, Search, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import type { CurrentUserContext } from "@/lib/auth.functions";
import { signOutCurrentSession } from "@/lib/session.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RealAdmin } from "./real-admin";

export function AdminDashboard({ user }: { user: CurrentUserContext }) {
  const cache = useQueryClient();
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const leaving = useRef(false);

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
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-4 md:px-10">
          <div className="flex items-center gap-4">
            <Link to="/" aria-label="Utsav home">
              <img
                src="/utsav-horizontal-logo-navbar.svg"
                alt="Utsav"
                className="h-11 max-w-[155px] object-contain"
              />
            </Link>
            <div className="hidden items-center gap-2 border-l pl-4 text-sm font-semibold sm:flex">
              <ShieldCheck className="h-4 w-4 text-primary" /> Administration
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm font-medium md:block">{user.name}</span>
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
          <label className="relative w-full sm:order-last">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search platform records"
              placeholder="Search users, workspaces and records"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
              maxLength={150}
            />
          </label>
        </div>
      </header>
      <main className="mx-auto max-w-[1440px] px-5 py-8 md:px-10">
        <RealAdmin search={search} userId={user.id} />
      </main>
    </div>
  );
}
