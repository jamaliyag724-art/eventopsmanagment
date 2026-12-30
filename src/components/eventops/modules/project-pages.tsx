import { workspaceQueryKeys } from "@/lib/workspace-query-keys";
import { useState, type ReactNode, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";
import type { CurrentUserContext } from "@/lib/auth.functions";
import {
  getWorkspaceSettings,
  simulatePlan,
  listDocuments,
  uploadDocument,
  downloadDocument,
  removeDocument,
} from "@/lib/project.functions";
import { getOrganizationOverview } from "@/lib/overview.functions";
import { csvCell, prettyStatus } from "@/lib/records.config";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
export const panel = "rounded-xl border border-border bg-card p-5 shadow-sm";
export const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(n);
export const showError = (e: unknown) =>
  toast.error(e instanceof Error ? e.message : "Action failed. Try again.");
export function PageTitle({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
export function DataState({
  loading,
  error,
  retry,
  children,
}: {
  loading: boolean;
  error: boolean;
  retry: () => void;
  children: ReactNode;
}) {
  return loading ? (
    <div className={panel} role="status">
      Loading workspace…
    </div>
  ) : error ? (
    <div className={panel}>
      <p className="text-sm">Unable to load records.</p>
      <Button className="mt-3" variant="outline" onClick={retry}>
        Retry
      </Button>
    </div>
  ) : (
    <>{children}</>
  );
}
function assertResult(result: { error?: { message?: string | undefined } | null | undefined }) {
  if (result.error) throw new Error(result.error.message ?? "Action failed.");
}
export function SettingsWorkspace({ user }: { user: CurrentUserContext }) {
  const org = user.activeOrganizationId!,
    q = useQuery({
      queryKey: ["tenant", org, user.id, "settings"],
      queryFn: () => getWorkspaceSettings(),
    }),
    qc = useQueryClient(),
    router = useRouter();
  const [name, setName] = useState(user.name),
    [current, setCurrent] = useState(""),
    [password, setPassword] = useState(""),
    [email, setEmail] = useState(""),
    [role, setRole] = useState<"member" | "manager" | "admin">("member"),
    [invite, setInvite] = useState(""),
    [busy, setBusy] = useState(false);
  async function action(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      await qc.invalidateQueries({ queryKey: ["tenant", org] });
      await router.invalidate();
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
        title="Workspace settings"
        description="Manage your account, team access and simulated subscription."
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <form
          className={panel + " space-y-3"}
          onSubmit={(e) => {
            e.preventDefault();
            void action(
              async () => assertResult(await authClient.updateUser({ name: name.trim() })),
              "Profile updated.",
            );
          }}
        >
          <h2 className="font-semibold">Your profile</h2>
          <label className="block text-xs">
            Full name
            <Input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label className="block text-xs">
            Account email
            <Input value={user.email} disabled />
          </label>
          <Button disabled={busy} type="submit">
            Save profile
          </Button>
        </form>
        <form
          className={panel + " space-y-3"}
          onSubmit={(e) => {
            e.preventDefault();
            void action(async () => {
              assertResult(
                await authClient.changePassword({
                  currentPassword: current,
                  newPassword: password,
                  revokeOtherSessions: true,
                }),
              );
              setCurrent("");
              setPassword("");
            }, "Password changed. Other sessions revoked.");
          }}
        >
          <h2 className="font-semibold">Password & security</h2>
          <label className="block text-xs">
            Current password
            <Input
              required
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
          <label className="block text-xs">
            New password (12+ characters)
            <Input
              required
              type="password"
              autoComplete="new-password"
              minLength={12}
              maxLength={128}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Button disabled={busy}>Change password</Button>
          <p className="text-xs text-muted-foreground">
            Email recovery is not enabled in this academic demo. Keep your password safe.
          </p>
        </form>
      </div>
      <DataState loading={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <>
            <div className={panel}>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-semibold">{d.organization.name}</h2>
                  <p className="text-xs text-muted-foreground">
                    Your role: {user.organizationRole}
                  </p>
                </div>
                <Badge>{d.organization.demoPlan} · demo</Badge>
              </div>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-muted-foreground">
                    <tr>
                      <th className="p-2">Member</th>
                      <th className="p-2">Role</th>
                      <th className="p-2">Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.members.map((m) => (
                      <tr key={m.id} className="border-t">
                        <td className="p-2">
                          {m.user.name}
                          <div className="text-xs text-muted-foreground">{m.user.email}</div>
                        </td>
                        <td className="p-2">{m.role}</td>
                        <td className="p-2">
                          {m.user.disabledAt ? "Suspended" : "Active"}
                          {d.admin && m.user.id !== user.id && !m.role.includes("owner") && (
                            <select
                              disabled={busy}
                              aria-label={"Role for " + m.user.name}
                              className="ml-2 rounded-md border bg-background p-1 text-xs"
                              value={m.role}
                              onChange={(e) => {
                                const next = e.target.value as "member" | "manager" | "admin";
                                if (confirm("Change member role?"))
                                  void action(
                                    async () =>
                                      assertResult(
                                        await authClient.organization.updateMemberRole({
                                          memberId: m.id,
                                          role: next,
                                          organizationId: org,
                                        }),
                                      ),
                                    "Member role updated.",
                                  );
                              }}
                            >
                              <option value="member">Member</option>
                              <option value="manager">Manager</option>
                              <option value="admin">Admin</option>
                            </select>
                          )}
                          {d.admin && m.user.id !== user.id && !m.role.includes("owner") && (
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={busy}
                              onClick={() => {
                                if (confirm("Remove this member from the workspace?"))
                                  void action(
                                    async () =>
                                      assertResult(
                                        await authClient.organization.removeMember({
                                          memberIdOrEmail: m.id,
                                          organizationId: org,
                                        }),
                                      ),
                                    "Member removed.",
                                  );
                              }}
                            >
                              Remove
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {d.admin && (
              <div className={panel + " space-y-4"}>
                <h2 className="font-semibold">Invite a team member</h2>
                <p className="text-xs text-muted-foreground">
                  No emails are sent. Share the invitation ID privately with the intended account.
                  This demo does not verify email ownership.
                </p>
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void action(async () => {
                      assertResult(
                        await authClient.organization.inviteMember({
                          email,
                          role,
                          organizationId: org,
                        }),
                      );
                      setEmail("");
                    }, "Invitation created.");
                  }}
                >
                  <Input
                    className="max-w-xs"
                    required
                    type="email"
                    placeholder="Member email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                  <select
                    className="rounded-md border bg-background px-3 text-sm"
                    value={role}
                    onChange={(e) => setRole(e.target.value as typeof role)}
                  >
                    <option value="member">Member</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Admin</option>
                  </select>
                  <Button disabled={busy}>Create invitation</Button>
                </form>
                {d.invitations.map((i) => (
                  <div
                    className="flex items-center justify-between gap-3 border-t pt-3 text-sm"
                    key={i.id}
                  >
                    <span>
                      {i.email} · {i.role}
                      <span className="block text-xs text-muted-foreground">
                        Expires {new Date(i.expiresAt).toLocaleDateString("en-IN")}
                      </span>
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(i.id);
                            toast.success("Invitation ID copied.");
                          } catch (e) {
                            showError(e);
                          }
                        }}
                      >
                        Copy ID
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() =>
                          void action(
                            async () =>
                              assertResult(
                                await authClient.organization.cancelInvitation({
                                  invitationId: i.id,
                                }),
                              ),
                            "Invitation cancelled.",
                          )
                        }
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <form
              className={panel + " space-y-3"}
              onSubmit={(e) => {
                e.preventDefault();
                void action(async () => {
                  assertResult(
                    await authClient.organization.acceptInvitation({ invitationId: invite.trim() }),
                  );
                  setInvite("");
                }, "Invitation accepted. Select the organization in the sidebar.");
              }}
            >
              <h2 className="font-semibold">Join another workspace</h2>
              <div className="flex gap-2">
                <Input
                  required
                  placeholder="Invitation ID"
                  value={invite}
                  onChange={(e) => setInvite(e.target.value)}
                />
                <Button disabled={busy}>Join</Button>
              </div>
            </form>
            <div className={panel + " space-y-4"}>
              <h2 className="font-semibold">Demo billing</h2>
              <p className="text-sm text-muted-foreground">
                Simulated plan selection only. No money, card details, bank account, external
                payment gateway or feature entitlements.
              </p>
              <div className="grid gap-3 md:grid-cols-3">
                {(
                  [
                    { id: "FREE", amount: 0 },
                    { id: "TEAM", amount: 999 },
                    { id: "STUDIO", amount: 2499 },
                  ] as const
                ).map((p) => (
                  <div key={p.id} className="rounded-lg border p-4">
                    <h3 className="font-semibold">{prettyStatus(p.id)}</h3>
                    <p className="mt-2 text-xl">
                      {inr(p.amount)}{" "}
                      <span className="text-xs text-muted-foreground">simulated</span>
                    </p>
                    <Button
                      className="mt-4 w-full"
                      variant={d.organization.demoPlan === p.id ? "secondary" : "outline"}
                      disabled={busy || !d.admin || d.organization.demoPlan === p.id}
                      onClick={() =>
                        void action(
                          () => simulatePlan({ data: { plan: p.id } }),
                          "Demo plan updated. No actual charge.",
                        )
                      }
                    >
                      {d.organization.demoPlan === p.id ? "Current plan" : "Simulate selection"}
                    </Button>
                  </div>
                ))}
              </div>
              {d.payments.map((p) => (
                <div className="flex justify-between border-t pt-2 text-sm" key={p.id}>
                  <span>
                    {prettyStatus(p.plan)} · {new Date(p.createdAt).toLocaleDateString("en-IN")}
                  </span>
                  <span>{inr(Number(p.amount))} · simulated</span>
                </div>
              ))}
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
export function DocumentsWorkspace({
  organizationId,
  userId,
}: {
  organizationId: string;
  userId: string;
}) {
  const q = useQuery({
      queryKey: ["tenant", organizationId, userId, "documents"],
      queryFn: () => listDocuments(),
    }),
    qc = useQueryClient(),
    [file, setFile] = useState<File>(),
    [busy, setBusy] = useState(false);
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file) return;
    if (file.size > 1048576) {
      toast.error("Maximum file size is 1 MB.");
      return;
    }
    const form = e.currentTarget;
    setBusy(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
        r.onerror = reject;
        r.readAsDataURL(file);
      });
      await uploadDocument({
        data: {
          fileName: file.name,
          mimeType: file.type as "application/pdf" | "image/png" | "image/jpeg",
          base64,
          category: "General",
        },
      });
      setFile(undefined);
      form.reset();
      await qc.invalidateQueries({ queryKey: ["tenant", organizationId] });
      toast.success("File stored.");
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }
  async function download(id: string) {
    setBusy(true);
    try {
      const d = await downloadDocument({ data: { id } });
      const b = Uint8Array.from(atob(d.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([b], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = d.fileName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }
  async function remove(id: string) {
    if (!confirm("Delete this document?")) return;
    setBusy(true);
    try {
      await removeDocument({ data: { id } });
      await q.refetch();
      toast.success("File removed.");
    } catch (e) {
      showError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-6">
      <PageTitle
        title="Documents"
        description="Private project files stored in your workspace database."
      />
      <DataState loading={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {q.data && (
          <>
            <div className={panel}>
              <p className="text-lg font-semibold">
                {(q.data.used / 1048576).toFixed(2)} / 20 MB used
              </p>
              <progress className="mt-2 w-full" value={q.data.used} max={q.data.limit} />
              <p className="mt-2 text-xs text-muted-foreground">
                PDF, PNG or JPEG · maximum 1 MB per file · demo storage only. Do not upload
                sensitive records.
              </p>
              {q.data.canWrite && (
                <form className="mt-4 flex flex-wrap items-center gap-3" onSubmit={upload}>
                  <Input
                    className="max-w-sm"
                    required
                    type="file"
                    accept="application/pdf,image/png,image/jpeg"
                    onChange={(e) => setFile(e.target.files?.[0])}
                  />
                  <Button disabled={busy || !file}>Upload</Button>
                </form>
              )}
            </div>
            <div className={panel + " space-y-3"}>
              {q.data.rows.length === 0 && (
                <p className="text-sm text-muted-foreground">No documents uploaded.</p>
              )}
              {q.data.rows.map((r) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
                  key={r.id}
                >
                  <div className="min-w-0 break-all text-sm font-medium">
                    {r.fileName}
                    <p className="text-xs text-muted-foreground">
                      {Math.ceil(r.sizeBytes / 1024)} KB ·{" "}
                      {new Date(r.createdAt).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void download(r.id)}
                    >
                      Download
                    </Button>
                    {q.data.canDelete && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void remove(r.id)}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </DataState>
    </div>
  );
}
export function AnalyticsWorkspace({
  organizationId,
  userId,
  intelligence = false,
}: {
  organizationId: string;
  userId: string;
  intelligence?: boolean;
}) {
  const q = useQuery({
      queryKey: workspaceQueryKeys.overview(organizationId, userId),
      queryFn: () => getOrganizationOverview(),
      staleTime: 20000,
    }),
    d = q.data;
  function exportReport() {
    if (!d) return;
    const csv = [
      "Metric,Value",
      ...Object.entries(d.metrics).map(([k, v]) => csvCell(k) + "," + csvCell(String(v))),
    ].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "utsav-workspace-report.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <div className="space-y-6">
      <PageTitle
        title={intelligence ? "Operational insights" : "Analytics & reports"}
        description={
          intelligence
            ? "Rule-based alerts calculated from your real workspace data."
            : "Live portfolio figures and budget tracking."
        }
      />
      <DataState loading={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {[
                { label: "Events", value: d.metrics.totalEvents },
                { label: "Tasks completed", value: d.metrics.doneTasks },
                { label: "Planned budget", value: inr(d.metrics.totalBudget) },
                { label: "Paid expenses (recorded)", value: inr(d.metrics.actualExpenses) },
              ].map((m) => (
                <div key={m.label} className={panel}>
                  <p className="text-xs text-muted-foreground">{m.label}</p>
                  <p className="mt-3 text-2xl font-semibold">{m.value}</p>
                </div>
              ))}
            </div>
            {intelligence ? (
              <div className={panel + " space-y-4"}>
                <h2 className="font-semibold">Needs attention</h2>
                {d.attentionItems.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No urgent issues detected by the current rules.
                  </p>
                ) : (
                  d.attentionItems.map((i) => (
                    <div className="flex justify-between items-center border-t pt-3" key={i.id}>
                      <div>
                        <p className="font-medium">{i.title}</p>
                        <p className="text-xs text-muted-foreground">{i.detail}</p>
                      </div>
                      <Link
                        className="text-sm text-primary underline"
                        to="/app/$module"
                        params={{ module: i.id === "pending-expenses" ? "finance" : "planning" }}
                      >
                        Review
                      </Link>
                    </div>
                  ))
                )}
                <p className="text-xs text-muted-foreground">
                  No AI API or external model is used.
                </p>
              </div>
            ) : (
              <>
                <div className={panel}>
                  <div className="flex justify-between items-center">
                    <h2 className="font-semibold">Planned budget vs recorded expenses</h2>
                    <Button variant="outline" onClick={exportReport}>
                      Export CSV
                    </Button>
                  </div>
                  <div className="h-72 mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={d.budgetSeries}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="month" />
                        <YAxis width={72} />
                        <Tooltip formatter={(value) => inr(Number(value))} />
                        <Area dataKey="planned" stroke="#b87535" fill="#f4d9b9" />
                        <Area dataKey="actual" stroke="#438273" fill="#b7dacd" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
                <div className={panel}>
                  <p className="text-sm">
                    Task completion:{" "}
                    {d.metrics.totalTasks
                      ? Math.round((d.metrics.doneTasks / d.metrics.totalTasks) * 100)
                      : 0}
                    % · overdue: {d.metrics.overdueTasks} · pending approvals:{" "}
                    {d.metrics.pendingApprovals}
                  </p>
                </div>
              </>
            )}
          </>
        )}
      </DataState>
    </div>
  );
}
