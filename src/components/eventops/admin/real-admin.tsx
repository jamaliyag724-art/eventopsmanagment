import { AdminRecords } from "./admin-records";
import { AdminStorage } from "./admin-storage";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getAdminData, administer } from "@/lib/project.functions";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { DataState, panel, inr, showError } from "../modules/project-pages";
import { AdminOverviewV2, AdminTrends, AdminFinanceV2 } from "./admin-v2-analytics";
import { AdminUsersV2, AdminActivityV2 } from "./admin-v2-accounts";
import { Heading, Refresh } from "./admin-v2-ui";

export const adminSections = [
  "Overview",
  "Users",
  "Organizations",
  "All records",
  "Documents",
  "Enquiries",
  "Finance",
  "Demo billing",
  "Traffic",
  "Activity",
] as const;
export type AdminSection = (typeof adminSections)[number];

export function RealAdmin({
  search,
  userId,
  managedMode = false,
  section,
  navigate,
}: {
  search: string;
  userId: string;
  managedMode?: boolean;
  section?: AdminSection;
  navigate?: (section: AdminSection) => void;
}) {
  const [local, setLocal] = useState<AdminSection>("Overview");
  const tab = section ?? local;
  const go = navigate ?? setLocal;
  return (
    <div className="space-y-5">
      {!section && (
        <nav aria-label="Administration sections" className="flex flex-wrap gap-2">
          {adminSections
            .filter((name) => !managedMode || name !== "Demo billing")
            .map((name) => (
              <Button
                size="sm"
                key={name}
                variant={tab === name ? "default" : "outline"}
                onClick={() => go(name)}
              >
                {name}
              </Button>
            ))}
        </nav>
      )}
      {tab === "Overview" ? (
        <AdminOverviewV2 userId={userId} navigate={go} />
      ) : tab === "Users" ? (
        <AdminUsersV2 userId={userId} search={search} />
      ) : tab === "Traffic" ? (
        <AdminTrends userId={userId} />
      ) : tab === "Finance" ? (
        <AdminFinanceV2 userId={userId} managedMode={managedMode} />
      ) : tab === "Activity" ? (
        <AdminActivityV2 userId={userId} search={search} />
      ) : tab === "Documents" ? (
        <>
          <Heading
            title="Documents"
            description="Monitor document allocation and metadata across workspaces."
          />
          <AdminStorage search={search} userId={userId} />
        </>
      ) : tab === "All records" ? (
        <>
          <Heading
            title="All records"
            description="Browse operational data across organizations."
          />
          <AdminRecords search={search} userId={userId} />
        </>
      ) : (
        <LegacyAdmin
          key={tab}
          tab={tab}
          search={search}
          userId={userId}
          managedMode={managedMode}
        />
      )}
    </div>
  );
}

function LegacyAdmin({
  search,
  userId,
  tab,
  managedMode = false,
}: {
  search: string;
  userId: string;
  tab: "Organizations" | "Enquiries" | "Demo billing";
  managedMode?: boolean;
}) {
  const q = useQuery({
    queryKey: ["platform", userId, "admin"],
    queryFn: () => getAdminData(),
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const matches = (...x: unknown[]) =>
    x.join(" ").toLowerCase().includes(search.toLowerCase().trim());
  async function change(
    kind: "user" | "organization" | "enquiry",
    id: string,
    status:
      | "enabled"
      | "disabled"
      | "NEW"
      | "REVIEWED"
      | "CONTACTED"
      | "DISCUSSION"
      | "CONVERTED"
      | "CLOSED",
  ) {
    if (!confirm("Apply this change?")) return;
    setBusy(true);
    try {
      await administer({ data: { kind, id, status } });
      await qc.invalidateQueries({ queryKey: ["platform", userId] });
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
      <Heading
        title={tab}
        description={
          tab === "Organizations"
            ? "Review and manage organization access."
            : tab === "Enquiries"
              ? "Review contact enquiries from the public site."
              : "Simulated subscription transactions. No real payments."
        }
      >
        <Refresh fetching={q.isFetching} onClick={() => void q.refetch()} />
      </Heading>
      <DataState loading={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <div className={panel + " space-y-3"}>
            <p className="text-xs text-muted-foreground">
              Recent records (up to {tab === "Demo billing" ? 100 : 200}) · browse full lists in All
              records
            </p>
            {tab === "Organizations" &&
              !d.organizations.filter((o) => matches(o.name, o.demoPlan)).length && (
                <p className="text-sm text-muted-foreground">No matching organizations.</p>
              )}
            {tab === "Enquiries" &&
              !d.enquiries.filter((e) => matches(e.name, e.email, e.message)).length && (
                <p className="text-sm text-muted-foreground">No matching enquiries.</p>
              )}
            {tab === "Demo billing" &&
              !d.payments.filter((p) => matches(p.organization.name, p.plan)).length && (
                <p className="text-sm text-muted-foreground">No matching simulated transactions.</p>
              )}
            {tab === "Organizations" &&
              d.organizations
                .filter((o) => matches(o.name, o.demoPlan))
                .map((o) => (
                  <div className="flex flex-wrap justify-between gap-2 border-t py-3" key={o.id}>
                    <div>
                      <p className="font-medium">{o.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {o._count.members} members · {o._count.events} events ·{" "}
                        {!managedMode && o.demoPlan + " · "}
                        {o.disabledAt ? "Suspended" : "Active"}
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
                      {e.email} · {e.phone} · {new Date(e.createdAt).toLocaleDateString("en-IN")}
                    </p>
                    <p className="whitespace-pre-wrap break-words text-sm">{e.message}</p>
                    <div className="flex gap-2 items-center text-sm">
                      <label>
                        Follow-up status{" "}
                        <select
                          className="rounded border p-2"
                          disabled={busy}
                          value={e.status}
                          onChange={(event) =>
                            void change(
                              "enquiry",
                              e.id,
                              event.target.value as Parameters<typeof change>[2],
                            )
                          }
                        >
                          {Object.entries({
                            NEW: "New",
                            REVIEWED: "Reviewed",
                            CONTACTED: "Contacted",
                            DISCUSSION: "In discussion",
                            CONVERTED: "Converted",
                            CLOSED: "Closed",
                          }).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                ))}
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
      </DataState>
    </div>
  );
}
