import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  managedStaffList,
  saveManagedStaff,
  enterManagedWorkspace,
} from "@/lib/managed-access.functions";
import { ErrorNotice, Pagination } from "../client-workflow-ui";
export function ManagedStaff({ userId }: { userId: string }) {
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [roles, setRoles] = useState<Record<string, "admin" | "manager" | "member">>({});
  const qc = useQueryClient();
  const key = ["managed-staff", userId];
  const q = useQuery({
    queryKey: [...key, search, page],
    queryFn: () => managedStaffList({ data: { search, page } }),
    retry: false,
  });
  if (q.isPending) return <p role="status">Checking management access…</p>;
  if (q.isError) return <ErrorNotice error={q.error} />;
  const data = q.data;
  async function change(id: string, approved: boolean, role: "admin" | "manager" | "member") {
    if (
      busy ||
      !confirm(
        approved
          ? "Grant this account access to UTSAV's internal operations? Only approve your own staff."
          : "Revoke this account's management access?",
      )
    )
      return;
    setBusy(true);
    setError(null);
    try {
      await saveManagedStaff({ data: { userId: id, approved, role } });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="rounded-lg border bg-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Event Management Console</h2>
          <p className="text-sm text-muted-foreground">
            Control access to UTSAV event operations. Customer accounts cannot enter the workspace.
          </p>
        </div>
        {data.enabled && data.organization && data.ownApproved && (
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await enterManagedWorkspace();
                location.assign("/app/clients");
              } catch (e) {
                setError(e);
                setBusy(false);
              }
            }}
          >
            Manage client requests
          </Button>
        )}
      </div>
      {!data.organization ? (
        <p className="text-sm">
          Set UTSAV_MANAGED_AGENCY_SLUG to your existing UTSAV organization. No staff can be
          approved until configured.
        </p>
      ) : (
        <>
          <p className="text-sm">
            <strong>{data.enabled ? "Utsav operations" : data.organization.name}</strong> ·{" "}
            {data.enabled ? "Customer access restricted" : "Local development legacy mode"}
          </p>
          {data.enabled && !data.ownApproved && (
            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 space-y-3">
              <h3 className="font-semibold">Set up your management access</h3>
              <p className="text-sm">
                Your platform administrator account can manage the event workspace after you
                explicitly approve your own access. This does not grant access to other users.
              </p>
              <Button disabled={busy} onClick={() => change(userId, true, "admin")}>
                Approve my management access
              </Button>
            </div>
          )}
          {data.enabled && data.ownApproved && (
            <p className="text-sm text-muted-foreground">
              Use Manage client requests to send quotations, share reports, message customers and
              update progress. The workspace also contains events, vendors, expenses and tasks.
            </p>
          )}
          <h3 className="font-semibold">Staff access</h3>
          <Input
            aria-label="Find staff account"
            placeholder="Search name or email"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
          <div className="divide-y">
            {data.users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{u.name}</p>
                  <p className="text-sm break-all text-muted-foreground">{u.email}</p>
                  <p className="text-xs">
                    {u.disabledAt
                      ? "Suspended"
                      : u.approved
                        ? "Approved staff · " + u.role
                        : "No management access"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!u.approved && (
                    <select
                      aria-label={"Staff role for " + u.name}
                      className="rounded-md border bg-background px-2 text-sm"
                      value={roles[u.id] ?? "manager"}
                      onChange={(e) =>
                        setRoles((v) => ({
                          ...v,
                          [u.id]: e.target.value as "admin" | "manager" | "member",
                        }))
                      }
                    >
                      <option value="manager">Manager</option>
                      <option value="admin">Admin</option>
                      <option value="member">Member</option>
                    </select>
                  )}
                  <Button
                    size="sm"
                    variant={u.approved ? "outline" : "default"}
                    disabled={busy || (!!u.disabledAt && !u.approved)}
                    onClick={() => change(u.id, !u.approved, roles[u.id] ?? "manager")}
                  >
                    {u.approved ? "Revoke access" : "Approve staff"}
                  </Button>
                </div>
              </div>
            ))}
          </div>
          <Pagination page={page} hasNext={data.hasNext} setPage={setPage} />
        </>
      )}
      <ErrorNotice error={error} />
    </section>
  );
}
