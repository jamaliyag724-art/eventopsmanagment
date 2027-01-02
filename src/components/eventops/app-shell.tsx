import { readBudget, discardBudget, budgetNotes, eventKinds } from "@/lib/budget-draft";
import { lazy, Suspense, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";
import { Skeleton } from "@/components/ui/skeleton";
import type { ElementType, ReactNode } from "react";
import {
  ShieldCheck,
  CalendarDays,
  ClipboardList,
  Wallet,
  Activity,
  Plus,
  Sparkles,
  MapPin,
  ArrowUpRight,
  LayoutGrid,
  List as ListIcon,
  CalendarCheck2,
  Search,
} from "lucide-react";
import { Link } from "@tanstack/react-router";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { Sidebar } from "./layout/sidebar";
import { Topbar } from "./layout/topbar";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { modules, events, tasks, vendors, budgetSeries, moduleDescriptions } from "./data";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";

import { EventCoverImage } from "./event-cover-image";

import { moduleResources } from "@/lib/records.config";
import type { CurrentUserContext } from "@/lib/auth.functions";
import { createOrganizationEvent, listOrganizationEvents } from "@/lib/events.functions";
import { getOrganizationOverview } from "@/lib/overview.functions";

const ModuleWorkspace = lazy(() =>
  import("./modules/module-workspace").then((m) => ({ default: m.ModuleWorkspace })),
);
const RealAdmin = lazy(() => import("./admin/real-admin").then((m) => ({ default: m.RealAdmin })));
const RecordsWorkspace = lazy(() =>
  import("./modules/records-workspace").then((m) => ({ default: m.RecordsWorkspace })),
);
const SettingsWorkspace = lazy(() =>
  import("./modules/project-pages").then((m) => ({ default: m.SettingsWorkspace })),
);
const DocumentsWorkspace = lazy(() =>
  import("./modules/project-pages").then((m) => ({ default: m.DocumentsWorkspace })),
);
const AnalyticsWorkspace = lazy(() =>
  import("./modules/project-pages").then((m) => ({ default: m.AnalyticsWorkspace })),
);

const ClientRequestsWorkspace = lazy(() =>
  import("./modules/client-requests").then((m) => ({ default: m.ClientRequestsWorkspace })),
);

function WorkspaceSectionSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading workspace section"
      aria-busy="true"
      className="space-y-5"
    >
      <Skeleton className="h-9 w-56" />
      <Skeleton className="h-4 w-2/3 max-w-xl" />
      <div className="grid gap-3 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-64 rounded-xl" />
    </div>
  );
}

export function AppShell({
  module = "overview",
  admin = false,
  user,
}: {
  module?: string;
  admin?: boolean;
  user: CurrentUserContext;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const orgId = user.activeOrganizationId ?? "";

  const current = admin
    ? { label: "Platform Overview", slug: "admin", icon: ShieldCheck }
    : modules.find((item) => item.slug === module);

  const title = current?.label ?? "Overview";

  return (
    <div className="app-frame min-h-screen bg-background text-foreground">
      <Sidebar
        module={module}
        admin={admin}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        user={user}
      />

      <div
        className={`min-h-screen transition-[margin] duration-200 ${
          collapsed ? "md:ml-[76px]" : "md:ml-[264px]"
        }`}
      >
        <Topbar
          title={title}
          hideSearch={module === "clients"}
          user={user}
          search={search}
          setSearch={setSearch}
          setMobileOpen={setMobileOpen}
          notificationsOpen={notificationsOpen}
          setNotificationsOpen={setNotificationsOpen}
        />
        <main
          key={JSON.stringify([user.id, orgId, module])}
          className="mx-auto w-full max-w-[1540px] px-4 pb-12 pt-7 md:px-8 md:pt-9"
        >
          <Suspense fallback={<WorkspaceSectionSkeleton />}>
            {admin ? (
              <RealAdmin search={search} userId={user.id} />
            ) : module === "overview" ? (
              <Overview search={search} organizationId={orgId} userId={user.id} />
            ) : module === "clients" ? (
              <ClientRequestsWorkspace
                organizationId={orgId}
                userId={user.id}
                role={user.organizationRole}
                search={search}
              />
            ) : module === "planning" ? (
              <ModuleWorkspace
                module={module}
                search={search}
                organizationId={orgId}
                userId={user.id}
              />
            ) : module === "settings" ? (
              <SettingsWorkspace user={user} />
            ) : module === "documents" ? (
              <DocumentsWorkspace organizationId={orgId} userId={user.id} search={search} />
            ) : module === "analytics" || module === "intelligence" ? (
              <AnalyticsWorkspace
                organizationId={orgId}
                userId={user.id}
                intelligence={module === "intelligence"}
              />
            ) : moduleResources[module] ? (
              <RecordsWorkspace
                module={module}
                search={search}
                organizationId={orgId}
                userId={user.id}
              />
            ) : (
              <p>Module not found.</p>
            )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.13em] text-muted-foreground">
            {eyebrow}
          </p>
        )}
        <h1 className="text-[26px] font-semibold tracking-[-0.6px] md:text-[30px]">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[13px] leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

function Stat({
  label,
  value,
  delta,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string;
  delta: string;
  icon: ElementType;
  tone?: string;
}) {
  return (
    <div className="u3-stat group rounded-xl border border-border/80 bg-card p-4 shadow-[0_2px_12px_rgba(38,32,24,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(38,32,24,0.07)]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
        <span
          className={`grid h-8 w-8 place-items-center rounded-lg ${tone === "accent" ? "bg-primary/10 text-primary" : "bg-secondary text-muted-foreground"}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <strong className="text-[25px] font-semibold tracking-[-0.8px]">{value}</strong>
        <span className="text-[10px] text-muted-foreground">{delta}</span>
      </div>
    </div>
  );
}

function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-[14px] font-semibold">{children}</h2>
      {action}
    </div>
  );
}

function formatToday() {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date());
}

type OverviewData = Awaited<ReturnType<typeof getOrganizationOverview>>;

function formatCompactINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatRelativeTime(value: string): string {
  const timestamp = new Date(value).getTime();
  const difference = Math.max(0, Date.now() - timestamp);
  const minutes = Math.floor(difference / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function Overview({
  search,
  organizationId,
  userId,
}: {
  search: string;
  organizationId: string;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const overviewQuery = useQuery({
    queryKey: workspaceQueryKeys.overview(organizationId, userId),
    queryFn: () => getOrganizationOverview(),
    enabled: Boolean(organizationId && userId),
    staleTime: 30_000,
  });
  const overview = overviewQuery.data ?? null;
  const loading = overviewQuery.isPending;
  const loadError = overviewQuery.isError
    ? overviewQuery.error instanceof Error
      ? overviewQuery.error.message
      : "Could not load workspace overview."
    : null;
  const loadOverview = async () => {
    await queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.tenant(organizationId) });
  };

  const metrics = overview?.metrics;
  const normalizedSearch = search.trim().toLowerCase();
  const filteredEvents = (overview?.upcomingEvents ?? [])
    .map(mapDatabaseEvent)
    .filter((event) =>
      `${event.name} ${event.type} ${event.venue}`.toLowerCase().includes(normalizedSearch),
    );
  const filteredActivity = (overview?.recentActivity ?? []).filter((item) =>
    `${item.who} ${item.action} ${item.entity}`.toLowerCase().includes(normalizedSearch),
  );
  const filteredTasks = (overview?.upcomingTasks ?? []).filter((task) =>
    `${task.title} ${task.eventName} ${task.assigneeName}`.toLowerCase().includes(normalizedSearch),
  );
  const chartData = (overview?.budgetSeries ?? []).map((item) => ({
    month: item.month,
    planned: item.planned / 100000,
    actual: item.actual / 100000,
  }));
  const completionRate =
    metrics && metrics.totalTasks > 0
      ? Math.round((metrics.doneTasks / metrics.totalTasks) * 100)
      : 0;

  return (
    <div className="space-y-7">
      <section className="u3-overview">
        <div>
          <p className="u3-date">{formatToday()}</p>
          <h1>{metrics?.totalEvents === 0 ? "Plan your first event" : "Workspace overview"}</h1>
          <p>
            {loading
              ? "Loading your workspace…"
              : loadError
                ? "Workspace data is unavailable."
                : metrics?.totalEvents === 0
                  ? "Review client requests or create an internal event, then coordinate tasks, vendors and budget."
                  : metrics?.totalTasks
                    ? metrics.doneTasks +
                      " of " +
                      metrics.totalTasks +
                      " tasks complete across your events."
                    : "Open Planning to add tasks and assign responsibilities."}
          </p>
          <div className="u3-shortcuts">
            <NewEventDialog onCreated={loadOverview} />
            <Link to="/app/$module" params={{ module: "planning" }}>
              Planning
            </Link>
            <Link to="/app/$module" params={{ module: "finance" }}>
              Finance
            </Link>
            <Link to="/app/$module" params={{ module: "documents" }}>
              Documents
            </Link>
          </div>
        </div>
        {metrics && metrics.totalTasks > 0 && (
          <div className="u3-completion">
            <strong>{completionRate}%</strong>Tasks complete
            <progress value={completionRate} max={100} aria-label="Tasks complete" />
          </div>
        )}
      </section>
      {metrics && (
        <details className="i-guide" open={!metrics.totalEvents}>
          <summary>
            Getting started · {Number(metrics.totalEvents > 0) + Number(metrics.totalTasks > 0)} of
            2 milestones
          </summary>
          <div>
            {[
              ["events", "Create your event", metrics.totalEvents],
              ["planning", "Assign your first task", metrics.totalTasks],
            ].map(([module, label, count]) => (
              <Link key={String(module)} to="/app/$module" params={{ module: String(module) }}>
                {count ? "✓" : "○"} {label} →
              </Link>
            ))}
            <Link to="/app/$module" params={{ module: "finance" }}>
              Review your expenses →
            </Link>
            <Link to="/app/$module" params={{ module: "settings" }}>
              Team settings →
            </Link>
          </div>
        </details>
      )}
      {loadError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
          <p className="font-semibold">Could not load live overview data</p>
          <p className="mt-1 text-muted-foreground">{loadError}</p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void overviewQuery.refetch()}
          >
            Retry
          </Button>
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Stat
          label="Total events"
          value={loading || !metrics ? "—" : String(metrics?.totalEvents ?? 0)}
          delta="In this workspace"
          icon={CalendarDays}
        />
        <Stat
          label="Upcoming"
          value={loading || !metrics ? "—" : String(metrics?.upcomingEvents ?? 0)}
          delta="Scheduled ahead"
          icon={CalendarDays}
          tone="accent"
        />
        <Stat
          label="Active tasks"
          value={loading || !metrics ? "—" : String(metrics?.activeTasks ?? 0)}
          delta="Not yet completed"
          icon={ClipboardList}
        />
        <Stat
          label="Total budget"
          value={loading || !metrics ? "—" : formatCompactINR(metrics?.totalBudget ?? 0)}
          delta="Across all events"
          icon={Wallet}
        />
        <Stat
          label="Actual expenses"
          value={loading || !metrics ? "—" : formatCompactINR(metrics?.actualExpenses ?? 0)}
          delta={
            metrics
              ? `${metrics.budgetUtilization.toFixed(1)}% of event budget`
              : "Across all events"
          }
          icon={Wallet}
          tone="accent"
        />
        <Stat
          label="Approvals"
          value={loading || !metrics ? "—" : String(metrics?.pendingApprovals ?? 0)}
          delta="Submitted expenses"
          icon={Activity}
        />
      </section>

      <div className="grid items-start gap-6 2xl:grid-cols-[minmax(0,1.65fr)_minmax(310px,0.85fr)]">
        <div className="min-w-0 space-y-7">
          <section>
            <SectionTitle
              action={
                <Link
                  to="/app/$module"
                  params={{ module: "events" }}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  All events ↗
                </Link>
              }
            >
              Upcoming events
            </SectionTitle>
            {loading ? (
              <div className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center text-xs text-muted-foreground">
                Loading upcoming events…
              </div>
            ) : filteredEvents.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {filteredEvents.map((event, index) => (
                  <article
                    key={event.id}
                    className="group overflow-hidden rounded-xl border border-border/80 bg-card shadow-[0_2px_12px_rgba(38,32,24,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(38,32,24,0.08)]"
                  >
                    <div className="relative h-36 overflow-hidden bg-secondary">
                      <EventCoverImage
                        src={getEventCoverImage(event)}
                        alt={`${event.name} — ${event.type} event in India`}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        loading={index < 2 ? "eager" : "lazy"}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/5" />
                      <div className="absolute bottom-3 left-3">
                        <span className="rounded-md border border-white/25 bg-black/25 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm">
                          {event.type}
                        </span>
                      </div>
                      <div className="absolute right-3 top-3">
                        <StatusBadge status={event.status} />
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="truncate text-[14px] font-semibold tracking-[-0.2px]">
                        {event.name}
                      </h3>
                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarDays className="h-3 w-3" />
                          {event.date}
                        </span>
                        <span className="truncate">{event.venue}</span>
                      </div>
                      <div className="mt-4 flex items-center gap-3">
                        <Progress value={event.progress} className="h-1.5 flex-1" />
                        <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
                          {event.progress}%
                        </span>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-card px-4 py-10 text-center text-xs text-muted-foreground">
                No upcoming events match your search.
              </div>
            )}
          </section>

          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_2px_12px_rgba(38,32,24,0.035)]">
              <SectionTitle>Budget utilization · last 6 months · ₹ lakh</SectionTitle>
              <div className="mb-2 flex items-baseline gap-2">
                <strong className="text-[27px] font-semibold tracking-[-0.8px]">
                  {loading ? "—" : `${(metrics?.budgetUtilization ?? 0).toFixed(1)}%`}
                </strong>
                <span className="text-[10px] text-muted-foreground">
                  paid expenses against event budgets
                </span>
              </div>
              <div className="h-[190px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 8, right: 4, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="planned-fill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--color-chart-3)" stopOpacity={0.2} />
                        <stop offset="100%" stopColor="var(--color-chart-3)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--color-border)" vertical={false} />
                    <XAxis
                      dataKey="month"
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 10, fill: "var(--color-muted-foreground)" }}
                    />
                    <YAxis
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 9, fill: "var(--color-muted-foreground)" }}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "var(--color-popover)",
                        border: "1px solid var(--color-border)",
                        borderRadius: 9,
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="planned"
                      name="Planned"
                      stroke="var(--color-chart-3)"
                      fill="url(#planned-fill)"
                      strokeWidth={1.8}
                    />
                    <Area
                      type="monotone"
                      dataKey="actual"
                      name="Paid"
                      stroke="var(--color-primary)"
                      fill="transparent"
                      strokeWidth={2.2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex gap-4 text-[10px] text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-chart-3" />
                  Planned event budgets
                </span>
                <span className="flex items-center gap-1.5">
                  <i className="h-2 w-2 rounded-full bg-primary" />
                  Paid expenses
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_2px_12px_rgba(38,32,24,0.035)]">
              <SectionTitle>Task completion</SectionTitle>
              <div className="flex items-end justify-between">
                <div>
                  <strong className="text-[27px] font-semibold tracking-[-0.8px]">
                    {loading ? "—" : `${completionRate}%`}
                  </strong>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">completed tasks</p>
                </div>
                <span className="text-[10px] text-muted-foreground">
                  {metrics?.totalTasks ?? 0} total tasks
                </span>
              </div>
              <div className="mt-6 flex h-3 w-full overflow-hidden rounded-full bg-secondary">
                <span
                  className="bg-primary"
                  style={{
                    width: `${metrics && metrics.totalTasks ? (metrics.doneTasks / metrics.totalTasks) * 100 : 0}%`,
                  }}
                />
                <span
                  className="bg-chart-2"
                  style={{
                    width: `${metrics && metrics.totalTasks ? (metrics.inProgressTasks / metrics.totalTasks) * 100 : 0}%`,
                  }}
                />
                <span
                  className="bg-secondary"
                  style={{
                    width: `${metrics && metrics.totalTasks ? (metrics.todoTasks / metrics.totalTasks) * 100 : 0}%`,
                  }}
                />
                <span
                  className="bg-chart-4"
                  style={{
                    width: `${metrics && metrics.totalTasks ? (metrics.blockedTasks / metrics.totalTasks) * 100 : 0}%`,
                  }}
                />
              </div>
              <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-3 text-[10px]">
                {[
                  { label: "Complete", count: metrics?.doneTasks ?? 0, color: "bg-primary" },
                  {
                    label: "In progress",
                    count: metrics?.inProgressTasks ?? 0,
                    color: "bg-chart-2",
                  },
                  {
                    label: "To do",
                    count: metrics?.todoTasks ?? 0,
                    color: "bg-muted-foreground/30",
                  },
                  { label: "Blocked", count: metrics?.blockedTasks ?? 0, color: "bg-chart-4" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-2">
                    <i className={`h-2 w-2 rounded-full ${item.color}`} />
                    <span className="text-muted-foreground">{item.label}</span>
                    <b className="ml-auto">{loading ? "—" : item.count}</b>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        <aside className="grid content-start gap-5 sm:grid-cols-2 2xl:grid-cols-1">
          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_2px_12px_rgba(38,32,24,0.035)]">
            <SectionTitle>Recent activity</SectionTitle>
            {loading ? (
              <p className="text-xs text-muted-foreground">Loading activity…</p>
            ) : filteredActivity.length ? (
              <div className="divide-y divide-border/70">
                {filteredActivity.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-secondary text-[10px] font-semibold">
                      {item.who
                        .split(" ")
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1 text-[11px] leading-relaxed">
                      <b>{item.who}</b> {item.action}
                      <div className="truncate text-muted-foreground">{item.entity}</div>
                    </div>
                    <span className="shrink-0 text-[9px] text-muted-foreground">
                      {formatRelativeTime(item.time)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No activity recorded yet.</p>
            )}
          </section>

          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_2px_12px_rgba(38,32,24,0.035)]">
            <SectionTitle
              action={
                <Link
                  to="/app/$module"
                  params={{ module: "planning" }}
                  className="text-[10px] font-semibold text-primary hover:underline"
                >
                  Task list ↗
                </Link>
              }
            >
              Coming up
            </SectionTitle>
            {loading ? (
              <p className="text-xs text-muted-foreground">Loading tasks…</p>
            ) : filteredTasks.length ? (
              <div className="space-y-3">
                {filteredTasks.slice(0, 4).map((task) => (
                  <div key={task.id} className="flex gap-3">
                    <span
                      className={`mt-0.5 h-4 w-4 shrink-0 rounded border ${task.priority === "HIGH" || task.priority === "URGENT" ? "border-primary bg-primary/10" : "border-border"}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium leading-snug">{task.title}</div>
                      <div className="mt-1 truncate text-[10px] text-muted-foreground">
                        {task.eventName} · {task.assigneeName}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] text-muted-foreground">
                      {task.dueAt ? formatEventDate(task.dueAt) : "No due date"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No open tasks with due dates.</p>
            )}
          </section>

          <section className="rounded-xl border border-border/80 bg-card p-5 shadow-[0_2px_12px_rgba(38,32,24,0.035)] sm:col-span-2 2xl:col-span-1">
            <SectionTitle>
              Needs attention{" "}
              <Badge variant="outline" className="ml-1 h-5 px-1.5 text-[9px]">
                {overview?.attentionItems.length ?? 0}
              </Badge>
            </SectionTitle>
            {overview?.attentionItems.length ? (
              <div className="divide-y divide-border/70">
                {overview.attentionItems.map((item) => (
                  <AlertRow
                    key={item.id}
                    title={item.title}
                    detail={item.detail}
                    label={item.label}
                  />
                ))}
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {loading ? "Checking workspace…" : "No outstanding items need attention."}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}

function AlertRow({ title, detail, label }: { title: string; detail: string; label: string }) {
  return (
    <button
      className="flex w-full items-center gap-3 border-b border-border/70 py-3 text-left last:border-0"
      onClick={() => toast.info(`${label}: ${title}`)}
    >
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-sm bg-accent text-primary">
        <span className="text-xs">!</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11px] font-medium">{title}</span>
        <span className="block truncate text-[10px] text-muted-foreground">{detail}</span>
      </span>
      <span className="text-[10px] font-medium text-primary">{label} →</span>
    </button>
  );
}

function StatusBadge({ status }: { status: string }) {
  const variant =
    status === "At risk" || status === "Review due" || status === "Conflict"
      ? "destructive"
      : status === "Confirmed" ||
          status === "Preferred" ||
          status === "Done" ||
          status === "Completed" ||
          status === "Active" ||
          status === "Resolved" ||
          status === "Current"
        ? "secondary"
        : "outline";

  return (
    <Badge
      variant={variant}
      className="whitespace-nowrap rounded-[3px] px-1.5 py-0 text-[9px] font-medium"
    >
      {status}
    </Badge>
  );
}

function NewEventDialog({
  onCreated,
}: {
  onCreated?: () => void | Promise<void>;
} = {}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [type, setType] = useState("Conference");
  const [city, setCity] = useState("");
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState<ReturnType<typeof readBudget>>(null);
  const withOverview = Boolean(onCreated);
  useEffect(() => {
    if (!withOverview) return;
    const saved = readBudget();
    if (saved) {
      setDraft(saved);
      setType(saved.eventType);
      setCity(saved.city);
      setOpen(true);
    }
  }, [withOverview]);
  const resetForm = () => {
    if (draft) {
      discardBudget();
      setDraft(null);
    }
    setName("");
    setDate("");
    setType("Conference");
    setCity("");
  };

  const create = async () => {
    if (name.trim().length < 2 || !date || city.trim().length < 2) {
      toast.error("Enter an event name, date and city to continue.");
      return;
    }

    setSaving(true);
    try {
      await createOrganizationEvent({
        data: {
          name: name.trim(),
          eventType: type,
          startAt: new Date(`${date}T12:00:00+05:30`).toISOString(),
          timezone: "Asia/Kolkata",
          city: city.trim(),
          ...(draft ? { budget: draft.total, description: budgetNotes(draft) } : {}),
        },
      });

      toast.success(`${name.trim()} saved to your workspace.`);
      resetForm();
      await onCreated?.();
      setOpen(false);
    } catch (error) {
      console.error("Failed to create event:", error);
      toast.error(error instanceof Error ? error.message : "Could not create the event.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen && !saving) resetForm();
      }}
    >
      <DialogTrigger asChild>
        <Button className="h-9 gap-2 rounded-sm px-3 text-xs">
          <Plus className="h-4 w-4" />
          New event
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-[480px] max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create an event</DialogTitle>
          <DialogDescription>
            Add the essential details. The event will be saved to your organization workspace.
          </DialogDescription>
        </DialogHeader>

        {draft && (
          <aside className="rounded-lg bg-muted p-3 text-sm">
            <b>Proposed budget · ₹{draft.total.toLocaleString("en-IN")}</b>
            <p>{budgetNotes(draft)}</p>
            <small>This split will be saved as event notes. No expenses will be posted.</small>
          </aside>
        )}
        <div className="grid gap-4 py-3">
          <label className="grid gap-1.5 text-xs font-medium">
            Event name
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Winter partner summit"
              minLength={2}
            />
          </label>

          <label className="grid gap-1.5 text-xs font-medium">
            Event date
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>

          <label className="grid gap-1.5 text-xs font-medium">
            Event type
            <Select value={type} onValueChange={setType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[...eventKinds, "Gala dinner", "Company meeting", "Partner forum"].map((item) => (
                  <SelectItem value={item} key={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </label>

          <label className="grid gap-1.5 text-xs font-medium">
            City
            <Input
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g. Ahmedabad"
            />
          </label>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              resetForm();
              setOpen(false);
            }}
            disabled={saving}
          >
            {draft ? "Discard draft" : "Cancel"}
          </Button>
          <Button onClick={create} disabled={saving}>
            {saving ? "Saving..." : "Create event"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type DatabaseEvent = Awaited<ReturnType<typeof listOrganizationEvents>>[number];

type EventRecord = {
  id: string;
  name: string;
  type: string;
  coverImageKey: string;
  date: string;
  venue: string;
  status: string;
  budget: string;
  progress: number;
};

function mapDatabaseEvent(event: DatabaseEvent & { progress?: number }): EventRecord {
  const statusLabels: Record<string, string> = {
    DRAFT: "Draft",
    PLANNING: "In planning",
    CONFIRMED: "Confirmed",
    IN_PROGRESS: "In progress",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
  };

  return {
    id: event.id,
    name: event.name,
    type: event.eventType,
    coverImageKey: eventCoverKeyByType[event.eventType] ?? "default",
    date: formatEventDate(event.startAt),
    venue: [event.venueName, event.city]
      .filter((value): value is string => Boolean(value))
      .join(" · "),
    status: statusLabels[event.status] ?? event.status,
    budget: event.budget === null ? "—" : formatINR(Number(event.budget)),
    progress: event.progress ?? (event.status === "COMPLETED" ? 100 : 0),
  };
}

const eventCoverImages: Record<string, string> = {
  conference: "/utsav-conference.webp",
  wedding: "/utsav-wedding.webp",
  navratri: "/utsav-navratri-garba.webp",
  diwali: "/utsav-diwali-leadership.webp",
  "college-fest": "/utsav-festival.webp",
  exhibition: "/utsav-exhibition.webp",
  default: "/utsav-conference.webp",
};

const eventCoverKeyByType: Record<string, string> = {
  Conference: "conference",
  Wedding: "wedding",
  Festival: "navratri",
  "College festival": "college-fest",
  "Corporate event": "exhibition",
  Exhibition: "exhibition",
  "Gala dinner": "wedding",
  "Public festival": "navratri",
  "Company meeting": "exhibition",
  "Partner forum": "exhibition",
};

function getEventCoverImage(event: Pick<EventRecord, "type" | "coverImageKey">): string {
  const key = event.coverImageKey || eventCoverKeyByType[event.type] || "default";
  return eventCoverImages[key] ?? eventCoverImages["default"]!;
}

function formatEventDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function parseBudgetAmount(value: string): number | null {
  const normalized = value.replace(/[₹,\s]/g, "");
  if (!normalized) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const amount = Number(normalized);
  return Number.isFinite(amount) && amount >= 0 ? amount : null;
}

function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function EventsPage({ search }: { search: string }) {
  const [eventItems, setEventItems] = useState<EventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [view, setView] = useState<"Grid" | "List">("Grid");
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("Date: soonest");
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [type, setType] = useState("Conference");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("");
  const [budget, setBudget] = useState("");

  const loadEvents = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const records = await listOrganizationEvents();
      setEventItems(records.map(mapDatabaseEvent));
    } catch (error) {
      console.error("Failed to load organization events:", error);
      setLoadError(error instanceof Error ? error.message : "Could not load events.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEvents();
  }, []);

  const normalizedSearch = search.trim().toLowerCase();
  const filteredEvents = eventItems
    .filter((event) => filter === "All" || event.status === filter)
    .filter((event) =>
      `${event.name} ${event.type} ${event.venue} ${event.status}`
        .toLowerCase()
        .includes(normalizedSearch),
    )
    .sort((a, b) => {
      if (sort === "Name: A–Z") return a.name.localeCompare(b.name);
      if (sort === "Progress: high to low") return b.progress - a.progress;
      if (sort === "Budget: high to low") {
        return (parseBudgetAmount(b.budget) ?? 0) - (parseBudgetAmount(a.budget) ?? 0);
      }
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });

  const upcomingCount = eventItems.filter(
    (event) =>
      event.status !== "Completed" &&
      new Date(event.date) >= new Date(new Date().setHours(0, 0, 0, 0)),
  ).length;
  const completedCount = eventItems.filter((event) => event.status === "Completed").length;
  const cancelledCount = eventItems.filter((event) => event.status === "Cancelled").length;
  const totalBudget = eventItems.reduce(
    (sum, event) => sum + (parseBudgetAmount(event.budget) ?? 0),
    0,
  );

  const createEvent = async () => {
    if (name.trim().length < 2 || !date || !city.trim()) {
      toast.error("Enter an event name, date and city.");
      return;
    }

    const budgetAmount = parseBudgetAmount(budget);
    if (budgetAmount === null) {
      toast.error("Enter a valid non-negative budget, for example 250000 or ₹2,50,000.");
      return;
    }

    setSaving(true);
    try {
      await createOrganizationEvent({
        data: {
          name: name.trim(),
          eventType: type,
          startAt: new Date(`${date}T12:00:00+05:30`).toISOString(),
          timezone: "Asia/Kolkata",
          venueName: venue.trim() || undefined,
          city: city.trim(),
          budget: budget.trim() ? budgetAmount : undefined,
          currency: "INR",
        },
      });

      await loadEvents();
      setName("");
      setDate("");
      setType("Conference");
      setVenue("");
      setCity("");
      setBudget("");
      setCreateOpen(false);
      setFilter("All");
      toast.success("Event saved to your organization workspace.");
    } catch (error) {
      console.error("Failed to create event:", error);
      toast.error(error instanceof Error ? error.message : "Could not create the event.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeading
        eyebrow="Utsav · Event portfolio"
        title="Events, thoughtfully organized."
        description="Create, track and manage every event from the first plan to the final wrap-up."
        action={
          <Button onClick={() => setCreateOpen(true)} className="h-9 gap-2 rounded-lg px-4 text-xs">
            <Plus className="h-4 w-4" /> New event
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          {
            label: "Total events",
            value: eventItems.length,
            note: "In this workspace",
            icon: CalendarDays,
          },
          {
            label: "Upcoming",
            value: upcomingCount,
            note: "Scheduled ahead",
            icon: CalendarCheck2,
          },
          {
            label: "Completed",
            value: completedCount,
            note: "Successfully delivered",
            icon: ClipboardList,
          },
          { label: "Cancelled", value: cancelledCount, note: "Cancelled events", icon: Activity },
        ].map((item, index) => (
          <div
            key={item.label}
            className="rounded-xl border border-border/80 bg-card p-4 shadow-[0_2px_12px_rgba(38,32,24,0.035)]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-muted-foreground">{item.label}</span>
              <span
                className={`grid h-8 w-8 place-items-center rounded-lg ${index === 3 ? "bg-destructive/10 text-destructive" : "bg-secondary text-muted-foreground"}`}
              >
                <item.icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-3 text-[26px] font-semibold tracking-tight">{item.value}</p>
            <p className="mt-0.5 text-[10px] text-muted-foreground">{item.note}</p>
          </div>
        ))}
      </div>

      <section className="rounded-xl border border-border/80 bg-card p-4 shadow-[0_2px_12px_rgba(38,32,24,0.035)] md:p-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold">Your event portfolio</h2>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {filteredEvents.length} of {eventItems.length} events shown · Total planned budget{" "}
              {new Intl.NumberFormat("en-IN", {
                style: "currency",
                currency: "INR",
                maximumFractionDigits: 0,
              }).format(totalBudget)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="h-9 w-[145px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "All",
                  "Draft",
                  "In planning",
                  "Confirmed",
                  "In progress",
                  "Completed",
                  "Cancelled",
                ].map((status) => (
                  <SelectItem key={status} value={status}>
                    {status === "All" ? "All statuses" : status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="h-9 w-[165px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Date: soonest">Date: soonest</SelectItem>
                <SelectItem value="Name: A–Z">Name: A–Z</SelectItem>
                <SelectItem value="Progress: high to low">Progress: high to low</SelectItem>
                <SelectItem value="Budget: high to low">Budget: high to low</SelectItem>
              </SelectContent>
            </Select>
            <Tabs value={view} onValueChange={(value) => setView(value as "Grid" | "List")}>
              <TabsList className="h-9">
                <TabsTrigger value="Grid" className="h-7 px-2.5">
                  <LayoutGrid className="h-3.5 w-3.5" />
                  <span className="sr-only">Grid view</span>
                </TabsTrigger>
                <TabsTrigger value="List" className="h-7 px-2.5">
                  <ListIcon className="h-3.5 w-3.5" />
                  <span className="sr-only">List view</span>
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        {loading ? (
          <div className="mt-5 rounded-lg border border-dashed border-border px-4 py-14 text-center text-xs text-muted-foreground">
            Loading events from your workspace...
          </div>
        ) : loadError ? (
          <div className="mt-5 rounded-lg border border-dashed border-destructive/40 px-4 py-10 text-center">
            <p className="text-sm font-medium">Could not load events</p>
            <p className="mt-2 text-xs text-muted-foreground">{loadError}</p>
            <Button variant="outline" size="sm" className="mt-4" onClick={() => void loadEvents()}>
              Retry
            </Button>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="mt-5 rounded-lg border border-dashed border-border px-4 py-14 text-center">
            <Search className="mx-auto h-5 w-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">No events found</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Try another search term or change the status filter.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => {
                setFilter("All");
              }}
            >
              Clear status filter
            </Button>
          </div>
        ) : view === "Grid" ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {filteredEvents.map((event, index) => (
              <article
                key={event.id}
                className="group overflow-hidden rounded-xl border border-border/80 bg-background transition-all hover:-translate-y-0.5 hover:shadow-[0_10px_28px_rgba(38,32,24,0.08)]"
              >
                <div className="relative h-40 overflow-hidden bg-secondary">
                  <EventCoverImage
                    src={getEventCoverImage(event)}
                    alt={`${event.name} — ${event.type} event setting`}
                    loading={index < 3 ? "eager" : "lazy"}
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/5" />
                  <span className="absolute bottom-3 left-3 rounded-md border border-white/25 bg-black/30 px-2 py-1 text-[10px] font-medium text-white backdrop-blur-sm">
                    {event.type}
                  </span>
                  <div className="absolute right-3 top-3">
                    <StatusBadge status={event.status} />
                  </div>
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-semibold">{event.name}</h3>
                      <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <CalendarDays className="h-3 w-3 shrink-0" />
                        {event.date}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 truncate text-[10px] text-muted-foreground">
                        <MapPin className="h-3 w-3 shrink-0" />
                        {event.venue}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs font-semibold">{event.budget}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <Progress value={event.progress} className="h-1.5 flex-1" />
                    <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
                      {event.progress}%
                    </span>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3">
                    <span className="text-[10px] text-muted-foreground">Planning progress</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 gap-1 px-2 text-[10px] text-primary"
                      onClick={() => setSelectedEvent(event)}
                    >
                      View details <ArrowUpRight className="h-3 w-3" />
                    </Button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto rounded-lg border border-border/70">
            <table className="w-full min-w-[760px] text-left">
              <thead className="bg-secondary/60">
                <tr>
                  {["Event", "Date", "Venue", "Budget", "Status", "Progress", ""].map((heading) => (
                    <th
                      key={heading}
                      className="px-4 py-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredEvents.map((event) => (
                  <tr key={event.id} className="border-t border-border/70 hover:bg-secondary/25">
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold">{event.name}</p>
                      <p className="mt-0.5 text-[10px] text-muted-foreground">{event.type}</p>
                    </td>
                    <td className="px-4 py-3 text-[11px] text-muted-foreground">{event.date}</td>
                    <td className="px-4 py-3 text-[11px] text-muted-foreground">{event.venue}</td>
                    <td className="px-4 py-3 text-[11px] font-medium">{event.budget}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={event.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Progress value={event.progress} className="h-1.5 w-16" />
                        <span className="text-[10px] text-muted-foreground">{event.progress}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-[10px]"
                        onClick={() => setSelectedEvent(event)}
                      >
                        Details
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>Create a new event</DialogTitle>
            <DialogDescription>
              Event details are saved to your organization database.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-medium sm:col-span-2">
              Event name
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Annual leadership summit"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Event date
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </label>
            <label className="grid gap-1.5 text-xs font-medium">
              Event type
              <Select value={type} onValueChange={setType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {[
                    "Conference",
                    "Gala dinner",
                    "Public festival",
                    "Company meeting",
                    "Partner forum",
                    "Exhibition",
                    "Wedding",
                    "Sports event",
                  ].map((item) => (
                    <SelectItem key={item} value={item}>
                      {item}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="grid gap-1.5 text-xs font-medium sm:col-span-2">
              Venue name (optional)
              <Input
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                placeholder="e.g. Riverfront Convention Centre"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium sm:col-span-2">
              City
              <Input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="e.g. Ahmedabad"
              />
            </label>
            <label className="grid gap-1.5 text-xs font-medium sm:col-span-2">
              Estimated budget
              <Input
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
                placeholder="e.g. 250000 or ₹2,50,000 (optional)"
                inputMode="decimal"
              />
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={createEvent} disabled={saving}>
              {saving ? "Saving..." : "Create event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => !open && setSelectedEvent(null)}
      >
        <DialogContent className="sm:max-w-[520px]">
          {selectedEvent && (
            <>
              <div className="relative -mx-6 -mt-6 mb-2 h-44 overflow-hidden rounded-t-lg">
                <EventCoverImage
                  src={getEventCoverImage(selectedEvent)}
                  alt={`${selectedEvent.name} — ${selectedEvent.type} event setting`}
                  loading="eager"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <div className="absolute bottom-3 left-4">
                  <span className="rounded bg-black/30 px-2 py-1 text-[10px] text-white">
                    {selectedEvent.type}
                  </span>
                </div>
              </div>
              <DialogHeader>
                <div className="flex items-center justify-between gap-3">
                  <DialogTitle>{selectedEvent.name}</DialogTitle>
                  <StatusBadge status={selectedEvent.status} />
                </div>
                <DialogDescription>Event overview · Organization workspace</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg bg-secondary/60 p-3">
                  <p className="text-[10px] text-muted-foreground">Event date</p>
                  <p className="mt-1 text-xs font-semibold">{selectedEvent.date}</p>
                </div>
                <div className="rounded-lg bg-secondary/60 p-3">
                  <p className="text-[10px] text-muted-foreground">Estimated budget</p>
                  <p className="mt-1 text-xs font-semibold">{selectedEvent.budget}</p>
                </div>
                <div className="col-span-2 rounded-lg bg-secondary/60 p-3">
                  <p className="text-[10px] text-muted-foreground">Venue</p>
                  <p className="mt-1 text-xs font-semibold">{selectedEvent.venue}</p>
                </div>
                <div className="col-span-2 rounded-lg bg-secondary/60 p-3">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-muted-foreground">Planning progress</span>
                    <b>{selectedEvent.progress}%</b>
                  </div>
                  <Progress value={selectedEvent.progress} className="mt-2 h-2" />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={() => setSelectedEvent(null)}>Close</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ModulePage({ module, search }: { module: string; search: string }) {
  const [view, setView] = useState("List");
  const [filter, setFilter] = useState("All");
  const [taskState, setTaskState] = useState(tasks.map((task) => task.status));

  const current = modules.find((item) => item.slug === module);

  if (!current) {
    return (
      <PageHeading
        title="Page not found"
        description="Choose a workspace module from the navigation."
      />
    );
  }

  const headingAction =
    module === "events" ? (
      <NewEventDialog />
    ) : (
      <Button
        className="h-9 gap-2 rounded-sm px-3 text-xs"
        onClick={() =>
          toast.success(`New ${current.label.toLowerCase().replace(/s₹/, "")} started`)
        }
      >
        <Plus className="h-4 w-4" />
        New {module === "planning" ? "task" : module === "vendors" ? "vendor" : "item"}
      </Button>
    );

  return (
    <>
      <PageHeading
        eyebrow="Utsav · Operations"
        title={current.label}
        description={moduleDescriptions[module] ?? "Keep the moving parts connected."}
        action={headingAction}
      />

      {module === "events" && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs value={view} onValueChange={setView}>
              <TabsList>
                <TabsTrigger value="List">List</TabsTrigger>
                <TabsTrigger value="Grid">Grid</TabsTrigger>
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-2">
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="h-9 w-36 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["All", "In planning", "Confirmed", "At risk", "Completed"].map((s) => (
                    <SelectItem key={s} value={s}>
                      {s} status
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <span className="text-[11px] text-muted-foreground">{events.length} events</span>
            </div>
          </div>

          {view === "List" ? (
            <DataTable
              headers={["Event", "Category", "Date", "Venue", "Status", "Budget"]}
              rows={events
                .filter(
                  (event) =>
                    (filter === "All" || event.status === filter) &&
                    `${event.name} ${event.type} ${event.venue}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                )
                .map((event) => [
                  event.name,
                  event.type,
                  event.date,
                  event.venue,
                  event.status,
                  event.budget,
                ])}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {events
                .filter(
                  (event) =>
                    (filter === "All" || event.status === filter) &&
                    `${event.name} ${event.type} ${event.venue}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                )
                .map((event, index) => (
                  <div key={event.name} className="overflow-hidden border border-border">
                    <div className={`h-2 ${index % 2 ? "bg-chart-2" : "bg-primary"}`} />
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">{event.name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{event.type}</p>
                        </div>
                        <StatusBadge status={event.status} />
                      </div>
                      <p className="mt-5 text-xs">{event.date}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{event.venue}</p>
                      <div className="mt-5 flex items-center gap-2">
                        <Progress value={event.progress} className="h-1.5 flex-1" />
                        <span className="text-[10px] text-muted-foreground">{event.progress}%</span>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {module === "planning" && (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs value={view} onValueChange={setView}>
              <TabsList>
                <TabsTrigger value="List">List</TabsTrigger>
                <TabsTrigger value="Board">Board</TabsTrigger>
                <TabsTrigger value="Calendar">Calendar</TabsTrigger>
              </TabsList>
            </Tabs>

            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="h-9 w-36 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["All", "To do", "In progress", "Done"].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s} tasks
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {view === "Board" ? (
            <div className="grid gap-4 md:grid-cols-3">
              {["To do", "In progress", "Done"].map((status) => (
                <section key={status} className="min-w-0">
                  <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                    <h2 className="text-xs font-semibold">{status}</h2>
                    <Badge variant="secondary" className="h-5 text-[9px]">
                      {taskState.filter((s) => s === status).length}
                    </Badge>
                  </div>

                  <div className="space-y-2">
                    {tasks.map(
                      (task, index) =>
                        taskState[index] === status &&
                        (filter === "All" || taskState[index] === filter) &&
                        `${task.title} ${task.event}`
                          .toLowerCase()
                          .includes(search.toLowerCase()) && (
                          <button
                            key={task.title}
                            onClick={() =>
                              setTaskState((prev) =>
                                prev.map((s, i) =>
                                  i === index
                                    ? s === "To do"
                                      ? "In progress"
                                      : s === "In progress"
                                        ? "Done"
                                        : "To do"
                                    : s,
                                ),
                              )
                            }
                            className="w-full border border-border bg-card p-3 text-left hover:border-primary/60"
                          >
                            <p className="text-xs font-medium">{task.title}</p>
                            <p className="mt-1.5 text-[10px] text-muted-foreground">{task.event}</p>
                            <div className="mt-3 flex items-center justify-between">
                              <span className="text-[10px] text-muted-foreground">
                                {task.owner}
                              </span>
                              <StatusBadge status={task.priority} />
                            </div>
                          </button>
                        ),
                    )}
                  </div>
                </section>
              ))}
            </div>
          ) : view === "Calendar" ? (
            <div className="grid grid-cols-2 border-l border-t border-border sm:grid-cols-4 lg:grid-cols-7">
              {[...Array(28)].map((_, i) => (
                <div key={i} className="min-h-24 border-b border-r border-border p-2">
                  <span className="text-[10px] text-muted-foreground">{i + 1}</span>
                  {[4, 9, 15, 20, 24].includes(i) && (
                    <button
                      onClick={() => toast.info("Event details opened")}
                      className="mt-2 block w-full truncate rounded-sm bg-secondary px-1 py-1 text-left text-[9px] text-secondary-foreground"
                    >
                      {events[i % events.length]?.name}
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <DataTable
              headers={["Task", "Event", "Owner", "Due date", "Priority", "Status"]}
              rows={tasks
                .map((task) => [
                  task.title,
                  task.event,
                  task.owner,
                  task.due,
                  task.priority,
                  task.status,
                ])
                .filter(
                  (row) =>
                    (filter === "All" || row[5] === filter) &&
                    row.join(" ").toLowerCase().includes(search.toLowerCase()),
                )}
            />
          )}
        </>
      )}

      {module === "vendors" && (
        <>
          <div className="mb-5 flex items-center justify-between">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="h-9 w-44 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[
                  "All",
                  "Catering",
                  "AV & Production",
                  "Floral & Decor",
                  "Transport",
                  "Photography",
                ].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-[11px] text-muted-foreground">
              {vendors.length} trusted partners
            </span>
          </div>

          <DataTable
            headers={["Vendor", "Category", "Contact", "Rating", "Events", "Status"]}
            rows={vendors
              .filter(
                (vendor) =>
                  (filter === "All" || vendor.category === filter) &&
                  `${vendor.name} ${vendor.category} ${vendor.contact}`
                    .toLowerCase()
                    .includes(search.toLowerCase()),
              )
              .map((v) => [v.name, v.category, v.contact, `★ ${v.rating}`, v.events, v.status])}
          />
        </>
      )}

      {module !== "events" && module !== "planning" && module !== "vendors" && (
        <GenericModule module={module} search={search} />
      )}
    </>
  );
}

function DataTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className="w-full overflow-x-auto border-y border-border">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="bg-secondary/60">
            {headers.map((h) => (
              <th
                key={h}
                className="px-3 py-3 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={`${row[0] ?? "row"}${i}`}
              className="border-t border-border/70 hover:bg-secondary/25"
            >
              {row.map((cell, j) => (
                <td
                  key={j}
                  className={`px-3 py-3.5 text-[11px] ${
                    j === 0 ? "font-medium text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {["Status", "Outcome", "Label"].includes(headers[j] ?? "") ? (
                    <StatusBadge status={cell} />
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
          {rows.length === 0 && (
            <tr>
              <td
                colSpan={headers.length}
                className="px-3 py-12 text-center text-xs text-muted-foreground"
              >
                Nothing matches your search.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

const sampleRows: Record<
  string,
  {
    headers: string[];
    rows: string[][];
    summary: [string, string, string][];
  }
> = {
  finance: {
    headers: ["Category", "Event", "Budget", "Actual", "Variance", "Status"],
    rows: [
      ["Venue & site", "Bengaluru Innovation Forum", "₹68,000", "₹64,250", "-₹3,750", "On track"],
      ["Production", "Bengaluru Innovation Forum", "₹74,000", "₹76,400", "+₹2,400", "Review due"],
      ["Catering", "Jaipur Palace Wedding", "₹24,500", "₹19,800", "-₹4,700", "On track"],
      [
        "Travel & transport",
        "Mumbai Diwali Leadership Summit",
        "₹18,000",
        "₹12,650",
        "-₹5,350",
        "On track",
      ],
    ],
    summary: [
      ["Portfolio budget", "₹9.42 Cr", "12 events"],
      ["Committed", "₹6.14 Cr", "65% utilized"],
      ["Pending approval", "₹18,400", "3 requests"],
    ],
  },
  workforce: {
    headers: ["Team member", "Department", "Assignment", "Next shift", "Availability", "Status"],
    rows: [
      ["Meera Shah", "Production", "Bengaluru Forum", "Nov 19 · 07:00", "Full time", "Assigned"],
      [
        "Isha Shah",
        "Guest experience",
        "Jaipur Wedding",
        "Nov 08 · 12:00",
        "Full time",
        "Assigned",
      ],
      ["Dev Shah", "Technical", "Delhi Spring Utsav", "Dec 05 · 08:00", "Limited", "Review due"],
      [
        "Arjun Patel",
        "Partnerships",
        "Mumbai Diwali Summit",
        "Nov 18 · 10:00",
        "Full time",
        "Assigned",
      ],
    ],
    summary: [
      ["Team members", "46", "Across 5 departments"],
      ["Shifts this week", "28", "4 events"],
      ["Open assignments", "6", "Need coverage"],
    ],
  },
  sponsors: {
    headers: ["Partner", "Package", "Event", "Commitment", "Deliverables", "Status"],
    rows: [
      ["Aarunya Foods", "Presenting", "Bengaluru Forum", "₹75,000", "8 of 10", "Active"],
      ["Narmada Bank", "Gold", "Bengaluru Forum", "₹40,000", "5 of 6", "Active"],
      ["Rangmanch Collective", "Community", "Jaipur Wedding", "₹18,000", "4 of 4", "Complete"],
      ["Saarthi Mobility", "Supporting", "Mumbai Diwali Summit", "₹22,500", "2 of 5", "Review due"],
    ],
    summary: [
      ["Active partners", "18", "Across all events"],
      ["Committed value", "₹384,500", "This season"],
      ["Deliverables due", "7", "Next 14 days"],
    ],
  },
  venues: {
    headers: ["Venue / resource", "Type", "Capacity", "Event booking", "Date", "Status"],
    rows: [
      [
        "Riverfront Event Grounds",
        "Outdoor festival grounds",
        "1,800",
        "Ahmedabad Navratri Nights",
        "Oct 24",
        "Confirmed",
      ],
      [
        "Rambagh Palace Lawns",
        "Palace wedding venue",
        "240",
        "Jaipur Palace Wedding",
        "Nov 08",
        "Confirmed",
      ],
      [
        "Main stage · Delhi Utsav",
        "Production resource",
        "—",
        "Delhi University Spring Utsav",
        "Jan 16",
        "Conflict",
      ],
      [
        "KTPO Convention Centre",
        "Conference venue",
        "620",
        "Bengaluru Innovation Forum",
        "Nov 19",
        "Confirmed",
      ],
    ],
    summary: [
      ["Partner venues", "24", "Across 4 cities"],
      ["Resources tracked", "138", "Equipment & spaces"],
      ["Conflicts to resolve", "1", "Delhi Spring Utsav"],
    ],
  },
  "live-operations": {
    headers: ["Incident / operation", "Event", "Owner", "Updated", "Priority", "Status"],
    rows: [
      [
        "Stage power redundancy check",
        "Delhi University Spring Utsav",
        "Dev Shah",
        "10 min ago",
        "High",
        "In progress",
      ],
      [
        "Guest transport arrival window",
        "Bengaluru Forum",
        "Meera Shah",
        "28 min ago",
        "Medium",
        "Monitoring",
      ],
      ["Final seating adjustment", "Jaipur Wedding", "Isha Shah", "1 hr ago", "Low", "Resolved"],
    ],
    summary: [
      ["Live events", "2", "Operations active"],
      ["Open incidents", "3", "1 high priority"],
      ["Team check-ins", "86%", "On site"],
    ],
  },
  analytics: {
    headers: [
      "Event",
      "Attendance",
      "Budget variance",
      "Task completion",
      "Vendor rating",
      "Outcome",
    ],
    rows: [
      ["Bengaluru Innovation Forum", "1,240 / 1,300", "-2.4%", "84%", "4.8 / 5", "On track"],
      ["Jaipur Palace Wedding", "186 / 200", "-5.8%", "72%", "4.9 / 5", "On track"],
      ["Mumbai Diwali Leadership Summit", "320 / 320", "+1.2%", "96%", "4.7 / 5", "Complete"],
    ],
    summary: [
      ["Events delivered", "28", "This year"],
      ["Avg. budget variance", "-3.1%", "Under budget"],
      ["Guest satisfaction", "4.8 / 5", "Post-event average"],
    ],
  },
  documents: {
    headers: ["Document", "Category", "Event", "Owner", "Updated", "Status"],
    rows: [
      [
        "Bengaluru Forum · Floor plan v4.pdf",
        "Production",
        "Bengaluru Forum",
        "Meera Shah",
        "Oct 14, 2026",
        "Current",
      ],
      [
        "Catering agreement.pdf",
        "Contract",
        "Jaipur Wedding",
        "Isha Shah",
        "Oct 13, 2026",
        "Review due",
      ],
      [
        "Brand partner asset guide.docx",
        "Partnerships",
        "Mumbai Diwali Summit",
        "Arjun Patel",
        "Oct 12, 2026",
        "Current",
      ],
      [
        "Safety & site plan.xlsx",
        "Operations",
        "Delhi Spring Utsav",
        "Dev Shah",
        "Oct 11, 2026",
        "Current",
      ],
    ],
    summary: [
      ["Documents", "246", "Across all events"],
      ["Awaiting review", "4", "Need your attention"],
      ["Recently added", "12", "This month"],
    ],
  },
  settings: {
    headers: ["Team member", "Role", "Department", "Last active", "Access", "Status"],
    rows: [
      ["Meera Shah", "Organization owner", "Leadership", "Just now", "Full access", "Active"],
      ["Isha Shah", "Event manager", "Production", "12 min ago", "Events & finance", "Active"],
      ["Dev Shah", "Operations lead", "Technical", "48 min ago", "Operations", "Active"],
      ["Arjun Patel", "Coordinator", "Partnerships", "2 hrs ago", "Events & sponsors", "Active"],
    ],
    summary: [
      ["Team members", "24", "3 pending invites"],
      ["Plan", "Studio", "₹4,999 / month"],
      ["Renewal date", "Dec 01", "Demo billing profile"],
    ],
  },
  intelligence: {
    headers: ["Signal", "Event", "Context", "Suggested next step", "Confidence", "Label"],
    rows: [
      [
        "Production spend trending 8% over estimate",
        "Bengaluru Innovation Forum",
        "Scenic vendor revision · updated today",
        "Review the revised line items",
        "High",
        "Demo insight",
      ],
      [
        "Task handoff may affect load-in",
        "Delhi University Spring Utsav",
        "3 dependencies due within 48 hours",
        "Confirm crew availability",
        "Medium",
        "Demo insight",
      ],
      [
        "Venue hold expires this Friday",
        "Bengaluru Innovation Forum",
        "Sabarmati Convention Centre · 620 guest capacity",
        "Ask venue to extend hold",
        "High",
        "Demo insight",
      ],
    ],
    summary: [
      ["Signals this week", "8", "Demo content"],
      ["Budget watchlist", "2", "Across 5 events"],
      ["Upcoming dependencies", "5", "Next 7 days"],
    ],
  },
};

function GenericModule({ module, search }: { module: string; search: string }) {
  const [selected, setSelected] = useState("Portfolio");
  const [dialogOpen, setDialogOpen] = useState(false);

  const data = sampleRows[module] ?? sampleRows["finance"];
  if (!data) return null;

  const rows = data.rows.filter((row) =>
    row.join(" ").toLowerCase().includes(search.toLowerCase()),
  );

  if (module === "intelligence") {
    return (
      <>
        <div className="mb-5 flex items-center gap-2 border-y border-border py-3 text-[11px] text-muted-foreground">
          <Sparkles className="h-4 w-4 text-primary" />
          <span>Illustrative insights · Demo content only</span>
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
          <section>
            <SectionTitle>Signals to review</SectionTitle>
            <DataTable headers={data.headers} rows={rows} />
          </section>

          <section className="border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Sparkles className="h-4 w-4 text-primary" />
              Portfolio brief
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              Across five upcoming events, two budgets are trending above early estimates. Three
              production tasks need an owner this week, and one venue hold is approaching its review
              date.
            </p>
            <div className="mt-4 border-t border-border pt-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Suggested checks
              </p>
              <ul className="mt-2 space-y-2 text-xs">
                <li>• Review revised scenic estimate</li>
                <li>• Confirm festival load-in crew</li>
                <li>• Extend Jio World Convention Centre venue hold</li>
              </ul>
            </div>
          </section>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {data.summary.map(([label, value, detail]) => (
          <div className="border-y border-border py-3" key={label}>
            <p className="text-[11px] text-muted-foreground">{label}</p>
            <div className="mt-1 flex items-baseline justify-between gap-2">
              <strong className="text-xl font-semibold">{value}</strong>
              <span className="text-[10px] text-muted-foreground">{detail}</span>
            </div>
          </div>
        ))}
      </div>

      {(module === "finance" || module === "analytics") && (
        <div className="mb-7 grid gap-8 lg:grid-cols-[1.25fr_0.75fr]">
          <section>
            <SectionTitle>Portfolio spend</SectionTitle>
            <div className="h-[185px] border-y border-border py-4">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={budgetSeries}>
                  <CartesianGrid stroke="var(--color-border)" vertical={false} />
                  <XAxis
                    dataKey="month"
                    tickLine={false}
                    axisLine={false}
                    tick={{
                      fontSize: 10,
                      fill: "var(--color-muted-foreground)",
                    }}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tick={{
                      fontSize: 9,
                      fill: "var(--color-muted-foreground)",
                    }}
                  />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="actual"
                    stroke="var(--color-primary)"
                    fill="var(--color-secondary)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section>
            <SectionTitle>Spend by category</SectionTitle>
            <div className="space-y-3 border-y border-border py-3">
              {[
                ["Venue & site", "₹184,200", 82],
                ["Production", "₹156,400", 68],
                ["Food & beverage", "₹118,600", 55],
                ["Travel & staffing", "₹74,300", 38],
              ].map(([name, total, value]) => (
                <div key={name as string}>
                  <div className="mb-1 flex justify-between text-[10px]">
                    <span>{name}</span>
                    <span className="text-muted-foreground">{total}</span>
                  </div>
                  <Progress value={value as number} className="h-1.5" />
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {module === "settings" && (
        <div className="mb-7 flex flex-wrap items-center gap-2">
          {[
            "Organization",
            "Team members",
            "Roles & permissions",
            "Notifications",
            "Preferences",
            "Subscription",
          ].map((tab) => (
            <Button
              key={tab}
              variant={selected === tab ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setSelected(tab)}
              className="h-8 text-[11px]"
            >
              {tab}
            </Button>
          ))}
        </div>
      )}

      {module === "live-operations" && (
        <div className="mb-5 grid gap-3 sm:grid-cols-3">
          <div className="border-l-2 border-primary pl-3">
            <p className="text-[10px] text-muted-foreground">Bengaluru Innovation Forum</p>
            <p className="mt-1 text-xs font-semibold">Production checks · Dec 05</p>
          </div>
          <div className="border-l-2 border-chart-2 pl-3">
            <p className="text-[10px] text-muted-foreground">Mumbai Diwali Leadership Summit</p>
            <p className="mt-1 text-xs font-semibold">Final checks · Nov 19</p>
          </div>
          <div className="border-l-2 border-chart-4 pl-3">
            <p className="text-[10px] text-muted-foreground">Delhi University Spring Utsav</p>
            <p className="mt-1 text-xs font-semibold">1 issue to resolve</p>
          </div>
        </div>
      )}

      {module === "documents" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            {["All files", "Contracts", "Production", "Operations"].map((tab) => (
              <Button
                key={tab}
                variant={selected === tab ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setSelected(tab)}
                className="h-8 text-[10px]"
              >
                {tab}
              </Button>
            ))}
          </div>

          <Button
            variant="outline"
            size="sm"
            className="h-8 text-[10px]"
            onClick={() => setDialogOpen(true)}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Upload document
          </Button>

          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add a document</DialogTitle>
                <DialogDescription>Select a document for your team library.</DialogDescription>
              </DialogHeader>

              <Input
                type="file"
                aria-label="Choose a document"
                onChange={() => toast.success("Document queued for upload in this prototype")}
              />

              <DialogFooter>
                <Button onClick={() => setDialogOpen(false)}>Done</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      )}

      {module === "venues" && (
        <div className="mb-5 flex items-center justify-between">
          <Tabs value={selected} onValueChange={setSelected}>
            <TabsList>
              <TabsTrigger value="Portfolio">Venues</TabsTrigger>
              <TabsTrigger value="Resources">Resources</TabsTrigger>
              <TabsTrigger value="Bookings">Bookings</TabsTrigger>
            </TabsList>
          </Tabs>

          <Button
            variant="outline"
            size="sm"
            className="h-8 text-[10px]"
            onClick={() => toast.info("Availability calendar opened")}
          >
            Availability calendar
          </Button>
        </div>
      )}

      <DataTable headers={data.headers} rows={rows} />

      {module === "settings" && (
        <div className="mt-7 border-y border-border py-5">
          <SectionTitle
            action={
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-[10px]"
                onClick={() => toast.success("Invite link copied")}
              >
                Invite team member
              </Button>
            }
          >
            Team access · {selected}
          </SectionTitle>
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
            Manage who can view and update your event plans. Role changes in this prototype are
            illustrative and do not provide real access control.
          </p>
        </div>
      )}
    </>
  );
}
