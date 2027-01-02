import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarDays,
  Database,
  Eye,
  HardDrive,
  IndianRupee,
  Mail,
  Building2,
  Users,
  Wallet,
  Handshake,
  ShieldCheck,
  ArrowUpRight,
  BarChart3,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import { Button } from "@/components/ui/button";
import { getAdminOverview, getAdminTrends, getAdminFinance } from "@/lib/admin-v2.functions";
import { formatDocumentBytes } from "@/lib/documents.config";
import type { TrendRange } from "@/lib/admin-v2.config";
import {
  adminPanel,
  Heading,
  Metric,
  QueryState,
  Refresh,
  Export,
  Table,
  Status,
  number,
  rupees,
  localTime,
  statusName,
  selectClass,
} from "./admin-v2-ui";

const chartColor = "#9f4e34";
const altColor = "#3e776d";
const dateLabel = (value: string) =>
  new Date(value + "T00:00:00Z").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
type TrendData = Awaited<ReturnType<typeof getAdminTrends>>;
function Change({ change, previous }: { change: number | null; previous: number }) {
  return (
    <>
      {change === null
        ? "No prior-period baseline"
        : (change > 0 ? "+" : "") + change.toFixed(1) + "% vs prior period"}{" "}
      · {number(previous)} previously
    </>
  );
}
function TrendChart({ data, kind }: { data: TrendData; kind: "views" | "registrations" }) {
  const title = kind === "views" ? "Public page views" : "New account registrations";
  const count = kind === "views" ? data.pageViews : data.signups;
  const color = kind === "views" ? chartColor : altColor;
  return (
    <section className={adminPanel + " min-w-0"}>
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {data.days} calendar days (UTC, today partial)
      </p>
      {count === 0 ? (
        <div className="flex h-[250px] items-center justify-center text-center text-sm text-muted-foreground">
          No {kind === "views" ? "recorded page views" : "new accounts"} in this period.
        </div>
      ) : (
        <div
          className="mt-5 h-[250px]"
          role="img"
          aria-label={title + ": " + count + " in selected range"}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.series} margin={{ top: 10, right: 10, left: -12, bottom: 0 }}>
              <CartesianGrid
                strokeDasharray="3 5"
                stroke="currentColor"
                opacity={0.08}
                vertical={false}
              />
              <XAxis
                dataKey="day"
                tickFormatter={dateLabel}
                minTickGap={24}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                labelFormatter={(value) => dateLabel(String(value))}
                formatter={(value) => [number(Number(value)), title]}
              />
              <Area
                type="monotone"
                dataKey={kind}
                stroke={color}
                fill={color}
                fillOpacity={0.12}
                strokeWidth={2}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
export function AdminTrends({ userId, overview = false }: { userId: string; overview?: boolean }) {
  const [days, setDays] = useState<TrendRange>(30);
  const query = useQuery({
    queryKey: ["platform", userId, "trends", days],
    queryFn: () => getAdminTrends({ data: { days } }),
    staleTime: 30000,
    retry: false,
  });
  const d = query.data;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {overview ? (
            <h2 className="text-lg font-semibold">Platform trends</h2>
          ) : (
            <Heading
              title="Traffic & registrations"
              description="Aggregate public page loads and newly created accounts."
            />
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Analytics date range"
            value={days}
            className={selectClass}
            onChange={(e) => setDays(Number(e.target.value) as TrendRange)}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <Refresh fetching={query.isFetching} onClick={() => void query.refetch()} />
          {!overview && d && (
            <Export
              filename={"utsav-traffic-" + days + "d.csv"}
              disabled={query.isError}
              rows={[
                ["UTC date", "Public page views", "Registrations"],
                ...d.series.map((r) => [r.day, r.views, r.registrations]),
              ]}
            />
          )}
        </div>
      </div>
      <QueryState
        pending={query.isPending}
        error={query.isError}
        retry={() => void query.refetch()}
      >
        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Metric
                title="Recorded page views"
                value={number(d.pageViews)}
                detail={<Change change={d.viewChange} previous={d.previousViews} />}
                icon={Eye}
              />
              <Metric
                title="New accounts"
                value={number(d.signups)}
                detail={<Change change={d.signupChange} previous={d.previousSignups} />}
                icon={Users}
              />
            </div>
            <div className="rounded-lg border bg-secondary/30 px-4 py-3 text-xs text-muted-foreground">
              <strong className="text-foreground">
                Traffic collection: {d.enabled ? "server enabled" : "disabled"}.{" "}
              </strong>
              {d.enabled
                ? "Public client build must also have tracking enabled."
                : "Existing counts remain visible; new views are not recorded."}{" "}
              Counts are approximate page loads, not unique visitors. Repeats and bots may count;
              today is incomplete.
            </div>
            <div className="grid gap-4 xl:grid-cols-2">
              <TrendChart data={d} kind="views" />
              <TrendChart data={d} kind="registrations" />
            </div>
            {!overview && (
              <section className={adminPanel + " space-y-4"}>
                <h2 className="font-semibold">Top public pages</h2>
                <Table
                  columns={["Page", "Recorded views", "Share"]}
                  rows={d.paths.map((r) => [
                    r.path,
                    number(r.count),
                    d.pageViews ? ((r.count / d.pageViews) * 100).toFixed(1) + "%" : "—",
                  ])}
                  empty="No public page views recorded for this range."
                />
              </section>
            )}
          </>
        )}
      </QueryState>
    </section>
  );
}

export function AdminOverviewV2({
  userId,
  navigate,
}: {
  userId: string;
  navigate: (
    section: "Users" | "Organizations" | "All records" | "Documents" | "Enquiries" | "Activity",
  ) => void;
}) {
  const q = useQuery({
    queryKey: ["platform", userId, "overview-v2"],
    queryFn: () => getAdminOverview(),
    staleTime: 30000,
    retry: false,
  });
  const d = q.data;
  return (
    <div className="space-y-6">
      <Heading title="Platform overview" description="Database snapshot across Utsav workspaces.">
        <Refresh fetching={q.isFetching} onClick={() => void q.refetch()} />
      </Heading>
      <QueryState pending={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              <Metric
                title="User accounts"
                value={number(d.users)}
                detail={
                  number(d.users - d.suspended) + " active · " + number(d.suspended) + " suspended"
                }
                icon={Users}
              />
              <Metric
                title="Organizations"
                value={number(d.organizations)}
                detail={number(d.organizations - d.suspendedOrganizations) + " active workspaces"}
                icon={Building2}
              />
              <Metric
                title="Events"
                value={number(d.events)}
                detail="All event statuses"
                icon={CalendarDays}
              />
              <Metric
                title="New enquiries"
                value={number(d.enquiries)}
                detail="Awaiting review"
                icon={Mail}
              />
            </div>
            <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
              <section className={adminPanel + " space-y-4"}>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold">Event status</h2>
                  <Button size="sm" variant="ghost" onClick={() => navigate("All records")}>
                    Records
                    <ArrowUpRight className="ml-1 h-3 w-3" />
                  </Button>
                </div>
                {d.statuses.length ? (
                  d.statuses.map((r) => (
                    <div key={r.status}>
                      <div className="mb-1.5 flex justify-between text-xs">
                        <span>{statusName(r.status)}</span>
                        <span className="font-medium tabular-nums">{number(r.count)}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-primary/70"
                          style={{ width: (d.events ? (r.count / d.events) * 100 : 0) + "%" }}
                        />
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">No events yet.</p>
                )}
              </section>
              <section className={adminPanel + " space-y-4"}>
                <div className="flex justify-between gap-2">
                  <h2 className="font-semibold">System & storage</h2>
                  <Status active={true}>Database reachable</Status>
                </div>
                <div className="flex items-center gap-3">
                  <Database className="h-5 w-5 text-primary" />
                  <div className="text-sm">
                    <p className="font-medium">PostgreSQL connection</p>
                    <p className="text-xs text-muted-foreground">
                      Last successful snapshot: {localTime(d.checkedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <HardDrive className="h-5 w-5 text-primary" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span>Document allocation</span>
                      <strong>
                        {formatDocumentBytes(d.storage.used)} /{" "}
                        {formatDocumentBytes(d.storage.limit)}
                      </strong>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{
                          width: Math.min(100, (d.storage.used / d.storage.limit) * 100) + "%",
                        }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {number(d.storage.count)} / {number(d.storage.countLimit)} records · not
                      database size
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-primary" />
                  <span className="text-sm">
                    {number(d.administrators)} active platform administrators
                  </span>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate("Documents")}>
                  Manage storage
                </Button>
              </section>
            </div>
            <AdminTrends userId={userId} overview />
            <section className={adminPanel + " space-y-4"}>
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Recent recorded activity</h2>
                <Button variant="ghost" size="sm" onClick={() => navigate("Activity")}>
                  Audit log
                  <ArrowUpRight className="ml-1 h-3 w-3" />
                </Button>
              </div>
              {d.recent.length ? (
                d.recent.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="rounded-lg bg-secondary p-2">
                        <Activity className="h-4 w-4 text-primary" />
                      </span>
                      <div>
                        <p className="font-medium">{r.action}</p>
                        <p className="text-xs text-muted-foreground">
                          {r.actor?.name ?? "System / deleted account"} ·{" "}
                          {r.organization?.name ?? "Platform"} · {r.entityType}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">{localTime(r.createdAt)}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No audit activity yet.</p>
              )}
            </section>
          </>
        )}
      </QueryState>
    </div>
  );
}

export function AdminFinanceV2({
  userId,
  managedMode = false,
}: {
  userId: string;
  managedMode?: boolean;
}) {
  const q = useQuery({
    queryKey: ["platform", userId, "finance-v2"],
    queryFn: () => getAdminFinance(),
    staleTime: 30000,
    retry: false,
  });
  const d = q.data;
  const paid = d?.expenses.find((r) => r.status === "PAID")?.amount ?? 0;
  const approved = d?.expenses.find((r) => r.status === "APPROVED")?.amount ?? 0;
  return (
    <div className="space-y-5">
      <Heading
        title="Financial overview"
        description="All-time operational finance records in INR. Not audited cash balances or platform revenue."
      >
        <Refresh fetching={q.isFetching} onClick={() => void q.refetch()} />
      </Heading>
      <QueryState pending={q.isPending} error={q.isError} retry={() => void q.refetch()}>
        {d && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
              <Metric
                title="Event budgets"
                value={rupees(d.totalBudget)}
                detail={number(d.budgetedEvents) + " non-cancelled events with positive budgets"}
                icon={IndianRupee}
              />
              <Metric
                title="Recorded paid expenses"
                value={rupees(paid)}
                detail="All INR expenses marked paid"
                icon={Wallet}
              />
              <Metric
                title="Approved, not paid"
                value={rupees(approved)}
                detail="Expenses currently marked approved"
                icon={BarChart3}
              />
              <Metric
                title="Sponsorship records"
                value={rupees(d.sponsors.reduce((n, r) => n + r.amount, 0))}
                detail="All statuses, including proposals; not collections"
                icon={Handshake}
              />
            </div>
            <section className={adminPanel + " space-y-3"}>
              <h2 className="font-semibold">Recorded paid budget utilization</h2>
              <p className="text-sm text-muted-foreground">
                Paid INR expenses attached to non-cancelled INR events with positive budgets,
                divided by those event budgets.
              </p>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-2xl font-semibold">
                  {d.utilization === null ? "Not available" : d.utilization.toFixed(1) + "%"}
                </span>
                <span className="text-sm">
                  {rupees(d.paidAgainstBudget)} / {rupees(d.totalBudget)}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-secondary">
                <div
                  className={
                    "h-full rounded-full " +
                    ((d.utilization ?? 0) > 100 ? "bg-destructive" : "bg-primary")
                  }
                  style={{ width: Math.min(100, Math.max(0, d.utilization ?? 0)) + "%" }}
                />
              </div>
              {d.otherCurrency > 0 && (
                <p className="text-xs text-muted-foreground">
                  {number(d.otherCurrency)} non-INR event, expense or sponsorship records excluded.
                </p>
              )}
            </section>
            <div className="grid gap-4 xl:grid-cols-2">
              <section className={adminPanel + " min-w-0 space-y-4"}>
                <h2 className="font-semibold">Expense amounts by status</h2>
                {d.expenses.length ? (
                  <div
                    className="h-[220px]"
                    role="img"
                    aria-label="Expense amounts grouped by recorded status"
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={d.expenses.map((r) => ({ ...r, status: statusName(r.status) }))}
                        margin={{ left: 6, right: 10 }}
                      >
                        <CartesianGrid strokeDasharray="3 5" opacity={0.15} vertical={false} />
                        <XAxis dataKey="status" tick={{ fontSize: 10 }} />
                        <YAxis
                          tick={{ fontSize: 10 }}
                          tickFormatter={(x) =>
                            Intl.NumberFormat("en-IN", { notation: "compact" }).format(x)
                          }
                        />
                        <Tooltip formatter={(v) => [rupees(Number(v)), "Recorded amount"]} />
                        <Bar
                          dataKey="amount"
                          fill={chartColor}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : null}
                <Table
                  columns={["Status", "Count", "INR amount"]}
                  rows={d.expenses.map((r) => [
                    statusName(r.status),
                    number(r.count),
                    rupees(r.amount),
                  ])}
                />
              </section>
              <section className={adminPanel + " space-y-4"}>
                <h2 className="font-semibold">Sponsorship status</h2>
                <Table
                  columns={["Status", "Count", "INR amount"]}
                  rows={d.sponsors.map((r) => [
                    statusName(r.status),
                    number(r.count),
                    rupees(r.amount),
                  ])}
                />
                {!managedMode && (
                  <div className="rounded-lg bg-secondary/50 p-4">
                    <h3 className="font-medium text-sm">Simulated billing</h3>
                    <p className="mt-2 text-xl font-semibold">{rupees(d.demo.amount)}</p>
                    <p className="text-xs text-muted-foreground">
                      {number(d.demo.count)} simulated transactions · no actual charges or revenue
                    </p>
                  </div>
                )}
              </section>
            </div>
            <Export
              filename="utsav-finance-summary-inr.csv"
              rows={[
                ["Metric", "Status", "Count", "INR amount"],
                ["Positive event budgets, non-cancelled", "", d.budgetedEvents, d.totalBudget],
                ["Paid expenses against those budgets", "PAID", "", d.paidAgainstBudget],
                ...d.expenses.map((r) => ["Expenses", r.status, r.count, r.amount]),
                ...d.sponsors.map((r) => ["Sponsorship", r.status, r.count, r.amount]),
                ...(!managedMode
                  ? [["Legacy simulated billing", "SIMULATED", d.demo.count, d.demo.amount]]
                  : []),
              ]}
            />
          </>
        )}
      </QueryState>
    </div>
  );
}
