import { AdminRecords } from "./admin-records";
import { AdminStorage } from "./admin-storage";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getAdminData, administer, getPublicTraffic } from "@/lib/project.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { PageTitle, DataState, panel, inr, showError } from "../modules/project-pages";
export function RealAdmin({ search, userId }: { search: string; userId: string }) {
  const q = useQuery({ queryKey: ["platform", userId, "admin"], queryFn: () => getAdminData() }),
    [tab, setTab] = useState("Users"),
    [busy, setBusy] = useState(false);
  const traffic = useQuery({
    queryKey: ["platform", userId, "traffic"],
    queryFn: () => getPublicTraffic(),
    enabled: tab === "Traffic",
  });
  const matches = (...x: unknown[]) =>
    x.join(" ").toLowerCase().includes(search.toLowerCase().trim());
  async function change(
    kind: "user" | "organization" | "enquiry",
    id: string,
    status: "enabled" | "disabled" | "NEW" | "REVIEWED" | "CLOSED",
  ) {
    if (!confirm("Apply this change?")) return;
    setBusy(true);
    try {
      await administer({ data: { kind, id, status } });
      await q.refetch();
      toast.success("Updated.");
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }
  const d = q.data;
  return (
    <div className="space-y-6">
      <PageTitle
        title="Platform administration"
        description="Manage Utsav accounts, organizations, enquiries and simulated billing. No access to passwords."
      />
      <DataState loading={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              {["Users", "Organizations", "Events", "New enquiries"].map((s, i) => (
                <div key={s} className={panel}>
                  <p className="text-xs text-muted-foreground">{s}</p>
                  <p className="mt-2 text-3xl font-semibold">{d.counts[i]}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                "Users",
                "Organizations",
                "All records",
                "Documents",
                "Enquiries",
                "Demo billing",
                "Traffic",
              ].map((s) => (
                <Button
                  key={s}
                  variant={tab === s ? "default" : "outline"}
                  onClick={() => setTab(s)}
                >
                  {s}
                </Button>
              ))}
            </div>
            {tab === "All records" ? (
              <AdminRecords search={search} userId={userId} />
            ) : tab === "Documents" ? (
              <AdminStorage search={search} userId={userId} />
            ) : (
              <div className={panel + " space-y-3"}>
                <p className="text-xs text-muted-foreground">
                  Recent records · browse full lists in All records
                </p>
                {tab === "Users" &&
                  d.users
                    .filter((u) => matches(u.name, u.email))
                    .map((u) => (
                      <div
                        className="flex flex-wrap justify-between gap-2 border-t py-3"
                        key={u.id}
                      >
                        <div>
                          <p className="font-medium">{u.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {u.email} · {u.platformRole} · {u.disabledAt ? "Suspended" : "Active"}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy || u.platformRole === "PLATFORM_ADMIN"}
                          onClick={() =>
                            void change("user", u.id, u.disabledAt ? "enabled" : "disabled")
                          }
                        >
                          {u.disabledAt ? "Restore" : "Suspend"}
                        </Button>
                      </div>
                    ))}
                {tab === "Organizations" &&
                  d.organizations
                    .filter((o) => matches(o.name, o.demoPlan))
                    .map((o) => (
                      <div
                        className="flex flex-wrap justify-between gap-2 border-t py-3"
                        key={o.id}
                      >
                        <div>
                          <p className="font-medium">{o.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {o._count.members} members · {o._count.events} events · {o.demoPlan}{" "}
                            demo · {o.disabledAt ? "Suspended" : "Active"}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            void change("organization", o.id, o.disabledAt ? "enabled" : "disabled")
                          }
                        >
                          {o.disabledAt ? "Restore" : "Suspend"}
                        </Button>
                      </div>
                    ))}
                {tab === "Enquiries" &&
                  d.enquiries
                    .filter((e) => matches(e.name, e.email, e.message))
                    .map((e) => (
                      <div className="border-t py-3 space-y-2" key={e.id}>
                        <p className="font-medium">
                          {e.name} · {e.company}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {e.email} · {e.phone} ·{" "}
                          {new Date(e.createdAt).toLocaleDateString("en-IN")}
                        </p>
                        <p className="whitespace-pre-wrap break-words text-sm">{e.message}</p>
                        <div className="flex gap-2 items-center text-xs">
                          {e.status}
                          {(["NEW", "REVIEWED", "CLOSED"] as const).map((s) => (
                            <Button
                              size="sm"
                              variant="outline"
                              key={s}
                              disabled={busy || e.status === s}
                              onClick={() => void change("enquiry", e.id, s)}
                            >
                              {s}
                            </Button>
                          ))}
                        </div>
                      </div>
                    ))}
                {tab === "Enquiries" && !d.enquiries.length && (
                  <p className="text-sm">No enquiries yet.</p>
                )}
                {tab === "Traffic" && (
                  <DataState
                    loading={traffic.isPending}
                    error={traffic.isError}
                    retry={() => void traffic.refetch()}
                  >
                    {traffic.data && (
                      <>
                        <p className="text-sm text-muted-foreground">
                          Approximate page views, last 30 days. Not unique visitors; bots and repeat
                          loads may be counted.{" "}
                          {traffic.data.enabled
                            ? "Enabled"
                            : "Disabled by default; enable only if you have database capacity."}
                        </p>
                        {traffic.data.rows.map((r) => (
                          <div key={r.path} className="flex justify-between border-t py-3 text-sm">
                            <span>{r.path}</span>
                            <span>{r.views}</span>
                          </div>
                        ))}
                      </>
                    )}
                  </DataState>
                )}
                {tab === "Demo billing" && (
                  <>
                    <p className="text-sm text-muted-foreground">
                      Simulated transactions only — no revenue or actual charges.
                    </p>
                    {d.payments
                      .filter((p) => matches(p.organization.name, p.plan))
                      .map((p) => (
                        <div className="flex justify-between border-t py-3 text-sm" key={p.id}>
                          <span>
                            {p.organization.name} · {p.plan}
                          </span>
                          <span>
                            {inr(Number(p.amount))} · {p.status}
                          </span>
                        </div>
                      ))}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
