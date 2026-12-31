import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  getAdminUsers,
  getAdminMemberships,
  setAdminMembershipRole,
  getAdminActivity,
} from "@/lib/admin-v2.functions";
import { administer } from "@/lib/project.functions";
import {
  editableRoles,
  type UsersInput,
  type ActivityInput,
  type RoleInput,
} from "@/lib/admin-v2.config";
import {
  adminPanel,
  Heading,
  QueryState,
  Refresh,
  Export,
  Table,
  Status,
  Pagination,
  useAdminSearch,
  localDate,
  localTime,
  selectClass,
} from "./admin-v2-ui";

type UserRow = Awaited<ReturnType<typeof getAdminUsers>>["rows"][number];
function Memberships({ account, userId }: { account: UserRow; userId: string }) {
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["platform", userId, "memberships", account.id, page],
    queryFn: () => getAdminMemberships({ data: { userId: account.id, page } }),
    retry: false,
  });
  async function change(
    membershipId: string,
    expectedRole: RoleInput["expectedRole"],
    role: RoleInput["role"],
  ) {
    if (
      !window.confirm(
        "Change this workspace membership from " +
          expectedRole +
          " to " +
          role +
          "? This changes the user's workspace permissions.",
      )
    )
      return;
    setBusy(true);
    try {
      await setAdminMembershipRole({ data: { membershipId, expectedRole, role } });
      toast.success("Workspace role updated.");
      await qc.invalidateQueries({ queryKey: ["platform", userId] });
    } catch {
      toast.error("Unable to change role. Refresh the membership and check its status.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <QueryState pending={q.isPending} error={q.isError} retry={() => void q.refetch()}>
      {q.data && (
        <div className="space-y-4">
          {q.data.rows.length ? (
            q.data.rows.map((r) => {
              const allowed =
                account.platformRole === "USER" &&
                account.id !== userId &&
                !account.disabledAt &&
                !r.suspended &&
                editableRoles.includes(r.role as RoleInput["role"]);
              return (
                <div
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
                >
                  <div>
                    <p className="text-sm font-medium">{r.organization}</p>
                    <p className="text-xs text-muted-foreground">
                      {r.role}
                      {r.suspended ? " · Suspended workspace" : ""}
                    </p>
                  </div>
                  {allowed ? (
                    <select
                      aria-label={"Workspace role for " + r.organization}
                      className={selectClass}
                      value={r.role}
                      disabled={busy || q.isFetching}
                      onChange={(e) =>
                        void change(
                          r.id,
                          r.role as RoleInput["expectedRole"],
                          e.target.value as RoleInput["role"],
                        )
                      }
                    >
                      {editableRoles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-muted-foreground">Protected</span>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">No workspace memberships.</p>
          )}
          <Pagination
            page={page}
            total={q.data.total}
            busy={busy || q.isFetching}
            setPage={setPage}
          />
        </div>
      )}
    </QueryState>
  );
}
export function AdminUsersV2({ userId, search }: { userId: string; search: string }) {
  const filter = useAdminSearch(search);
  return <UserDirectory key={filter} userId={userId} filter={filter} />;
}
function UserDirectory({ userId, filter }: { userId: string; filter: string }) {
  const [page, setPage] = useState(0);
  const [status, setStatus] = useState<UsersInput["status"]>("all");
  const [role, setRole] = useState<UsersInput["role"]>("all");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<UserRow | null>(null);
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["platform", userId, "users-v2", page, filter, status, role],
    queryFn: () => getAdminUsers({ data: { page, search: filter, status, role } }),
    retry: false,
  });
  const d = query.data;
  async function suspend(u: UserRow) {
    const enabled = !!u.disabledAt;
    if (
      !window.confirm(
        (enabled ? "Restore " : "Suspend ") +
          u.name +
          "?" +
          (enabled ? "" : " Their active sessions will be revoked."),
      )
    )
      return;
    setBusy(true);
    try {
      await administer({
        data: { kind: "user", id: u.id, status: enabled ? "enabled" : "disabled" },
      });
      toast.success(enabled ? "Account restored." : "Account suspended.");
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["platform", userId] });
    } catch {
      toast.error("Unable to update this account. Check administrator access and try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <Heading title="Users" description="Manage account access and review workspace memberships.">
        <Refresh fetching={query.isFetching} onClick={() => void query.refetch()} />
      </Heading>
      <section className={adminPanel + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Account status"
              className={selectClass}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as UsersInput["status"]);
                setPage(0);
              }}
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <select
              aria-label="Platform role"
              className={selectClass}
              value={role}
              onChange={(e) => {
                setRole(e.target.value as UsersInput["role"]);
                setPage(0);
              }}
            >
              <option value="all">All platform roles</option>
              <option value="USER">User</option>
              <option value="PLATFORM_ADMIN">Platform administrator</option>
            </select>
          </div>
          {d && (
            <Export
              filename={"utsav-users-page-" + (page + 1) + ".csv"}
              disabled={query.isError}
              rows={[
                ["Name", "Email", "Platform role", "Status", "Registered UTC", "Membership count"],
                ...d.rows.map((u) => [
                  u.name,
                  u.email,
                  u.platformRole,
                  u.disabledAt ? "Suspended" : "Active",
                  u.createdAt,
                  u._count.memberships,
                ]),
              ]}
            />
          )}
        </div>
        <QueryState
          pending={query.isPending}
          error={query.isError}
          retry={() => void query.refetch()}
        >
          {d && (
            <>
              <Table
                columns={[
                  "Account",
                  "Platform role",
                  "Status",
                  "Registered",
                  "Workspaces",
                  "Actions",
                ]}
                rows={d.rows.map((u) => [
                  <div>
                    <p className="font-medium">{u.name}</p>
                    <p className="mt-1 break-all text-xs text-muted-foreground">{u.email}</p>
                  </div>,
                  u.platformRole === "PLATFORM_ADMIN" ? "Administrator" : u.platformRole,
                  <Status active={!u.disabledAt}>{u.disabledAt ? "Suspended" : "Active"}</Status>,
                  localDate(u.createdAt),
                  u._count.memberships,
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => setSelected(u)}>
                      Memberships
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || u.platformRole === "PLATFORM_ADMIN" || u.id === userId}
                      onClick={() => void suspend(u)}
                    >
                      {u.disabledAt ? "Restore" : "Suspend"}
                    </Button>
                  </div>,
                ])}
              />
              <Pagination
                page={page}
                total={d.total}
                busy={busy || query.isFetching}
                setPage={setPage}
              />
              <p className="text-xs text-muted-foreground">
                CSV exports only the current page of matching records. Keep exported personal data
                private.
              </p>
            </>
          )}
        </QueryState>
      </section>
      <Dialog
        open={!!selected && !query.isError}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{selected?.name} · memberships</DialogTitle>
            <DialogDescription>
              Change ordinary workspace roles only. Owner, custom roles and platform administrators
              are protected. No platform privilege changes here.
            </DialogDescription>
          </DialogHeader>
          {selected && <Memberships key={selected.id} account={selected} userId={userId} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
export function AdminActivityV2({ userId, search }: { userId: string; search: string }) {
  const filter = useAdminSearch(search);
  return <ActivityDirectory key={filter} userId={userId} filter={filter} />;
}
function ActivityDirectory({ userId, filter }: { userId: string; filter: string }) {
  const [page, setPage] = useState(0);
  const [kind, setKind] = useState<ActivityInput["kind"]>("all");
  const q = useQuery({
    queryKey: ["platform", userId, "activity-v2", page, kind, filter],
    queryFn: () => getAdminActivity({ data: { page, kind, search: filter } }),
    retry: false,
  });
  const d = q.data;
  return (
    <div className="space-y-5">
      <Heading
        title="Activity & audit log"
        description="Recorded platform changes and workspace operations. Does not represent all login or security events."
      >
        <Refresh fetching={q.isFetching} onClick={() => void q.refetch()} />
      </Heading>
      <section className={adminPanel + " space-y-4"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <select
            aria-label="Activity type"
            value={kind}
            className={selectClass}
            onChange={(e) => {
              setKind(e.target.value as ActivityInput["kind"]);
              setPage(0);
            }}
          >
            <option value="all">All recorded actions</option>
            <option value="platform">Platform actions</option>
            <option value="workspace">Other actions</option>
          </select>
          {d && (
            <Export
              filename={"utsav-activity-page-" + (page + 1) + ".csv"}
              disabled={q.isError}
              rows={[
                ["UTC date and time", "Action", "Entity", "Actor", "Workspace"],
                ...d.rows.map((r) => [
                  r.createdAt,
                  r.action,
                  r.entityType,
                  r.actor?.name,
                  r.organization?.name,
                ]),
              ]}
            />
          )}
        </div>
        <QueryState pending={q.isPending} error={q.isError} retry={() => void q.refetch()}>
          {d && (
            <>
              <Table
                columns={["Date & time", "Action", "Entity", "Actor", "Workspace"]}
                rows={d.rows.map((r) => [
                  localTime(r.createdAt),
                  <span className="font-medium">{r.action}</span>,
                  r.entityType,
                  r.actor?.name ?? "System / deleted account",
                  r.organization?.name ?? "Platform",
                ])}
              />
              <Pagination page={page} total={d.total} busy={q.isFetching} setPage={setPage} />
              <p className="text-xs text-muted-foreground">
                Exports cover the current page. Audit metadata, IP addresses, sessions and
                credentials are not included.
              </p>
            </>
          )}
        </QueryState>
      </section>
    </div>
  );
}
