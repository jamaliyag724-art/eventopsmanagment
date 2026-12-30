import { useEffect, useId, useMemo, useState, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";
import {
  Activity,
  AlertTriangle,
  ArrowDownToLine,
  Filter,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  budgetSeries,
  events,
  moduleDescriptions,
  modules,
  tasks,
  vendors,
  workshops,
} from "../data";
import {
  createOrganizationTask,
  listTaskAssignees,
  deleteOrganizationTask,
  listOrganizationTasks,
  updateOrganizationTask,
} from "@/lib/tasks.functions";
import { listOrganizationEvents } from "@/lib/events.functions";

type Row = {
  id: number;
  name: string;
  detail: string;
  owner: string;
  date: string;
  status: string;
  priority: string;
};
const seed: Record<string, Row[]> = {
  planning: tasks.map((t, i) => ({
    id: i + 1,
    name: t.title,
    detail: t.event,
    owner: t.owner,
    date: t.due,
    status: t.status,
    priority: t.priority,
  })),
  workshops: workshops.map((workshop, i) => ({
    id: i + 1,
    name: workshop.name,
    detail: `${workshop.category} · ${workshop.venue}`,
    owner: workshop.organizer,
    date: `${workshop.date} · ${workshop.schedule}`,
    status: workshop.status,
    priority: `${workshop.registered} registered / ${workshop.capacity}`,
  })),
  vendors: vendors.map((v, i) => ({
    id: i + 1,
    name: v.name,
    detail: v.category,
    owner: v.contact,
    date: v.events,
    status: v.status,
    priority: `★ ${v.rating}`,
  })),
  finance: [
    {
      id: 1,
      name: "Venue & site",
      detail: "Bengaluru Innovation Forum",
      owner: "Meera Shah",
      date: "Nov 19",
      status: "On track",
      priority: "₹64,250 / ₹68,000",
    },
    {
      id: 2,
      name: "Production",
      detail: "Bengaluru Innovation Forum",
      owner: "Dev Shah",
      date: "Nov 19",
      status: "Review due",
      priority: "₹76,400 / ₹74,000",
    },
    {
      id: 3,
      name: "Catering",
      detail: "Jaipur Palace Wedding",
      owner: "Isha Shah",
      date: "Nov 08",
      status: "On track",
      priority: "₹19,800 / ₹24,500",
    },
    {
      id: 4,
      name: "Travel & transport",
      detail: "Mumbai Diwali Leadership Summit",
      owner: "Arjun Patel",
      date: "Nov 19",
      status: "On track",
      priority: "₹12,650 / ₹18,000",
    },
  ],
  workforce: [
    {
      id: 1,
      name: "Meera Shah",
      detail: "Production · Bengaluru Forum",
      owner: "Production",
      date: "Nov 19 · 07:00",
      status: "Assigned",
      priority: "Full time",
    },
    {
      id: 2,
      name: "Isha Shah",
      detail: "Guest experience · Jaipur Wedding",
      owner: "Guest experience",
      date: "Nov 08 · 12:00",
      status: "Assigned",
      priority: "Full time",
    },
    {
      id: 3,
      name: "Dev Shah",
      detail: "Technical · Delhi Spring Utsav",
      owner: "Technical",
      date: "Jan 16 · 08:00",
      status: "Review due",
      priority: "Limited",
    },
    {
      id: 4,
      name: "Arjun Patel",
      detail: "Partnerships · Mumbai Diwali Summit",
      owner: "Partnerships",
      date: "Nov 18 · 10:00",
      status: "Assigned",
      priority: "Full time",
    },
  ],
  sponsors: [
    {
      id: 1,
      name: "Aarunya Foods",
      detail: "Presenting · Bengaluru Forum",
      owner: "Meera Shah",
      date: "8 of 10 deliverables",
      status: "Active",
      priority: "₹75,000",
    },
    {
      id: 2,
      name: "Narmada Bank",
      detail: "Gold · Bengaluru Forum",
      owner: "Arjun Patel",
      date: "5 of 6 deliverables",
      status: "Active",
      priority: "₹40,000",
    },
    {
      id: 3,
      name: "Rangmanch Collective",
      detail: "Community · Jaipur Wedding",
      owner: "Arjun Patel",
      date: "4 of 4 deliverables",
      status: "Complete",
      priority: "₹18,000",
    },
    {
      id: 4,
      name: "Saarthi Mobility",
      detail: "Supporting · Mumbai Diwali Summit",
      owner: "Isha Shah",
      date: "2 of 5 deliverables",
      status: "Review due",
      priority: "₹22,500",
    },
  ],
  venues: [
    {
      id: 1,
      name: "Riverfront Event Grounds",
      detail: "Waterfront venue · Ahmedabad",
      owner: "Bengaluru Forum",
      date: "Nov 19",
      status: "Confirmed",
      priority: "1,800 capacity",
    },
    {
      id: 2,
      name: "Rambagh Palace Lawns",
      detail: "Palace wedding venue · Jaipur",
      owner: "Jaipur Palace Wedding",
      date: "Nov 08",
      status: "Confirmed",
      priority: "240 capacity",
    },
    {
      id: 3,
      name: "Main stage · Delhi Utsav",
      detail: "Production resource",
      owner: "Delhi University Spring Utsav",
      date: "Jan 16",
      status: "Conflict",
      priority: "Power check",
    },
    {
      id: 4,
      name: "The Jio World Convention Centre",
      detail: "Conference venue · Mumbai",
      owner: "Mumbai Diwali Leadership Summit",
      date: "Dec 05",
      status: "In planning",
      priority: "620 capacity",
    },
  ],
  "live-operations": [
    {
      id: 1,
      name: "Stage power redundancy check",
      detail: "Delhi University Spring Utsav",
      owner: "Dev Shah",
      date: "10 min ago",
      status: "In progress",
      priority: "High",
    },
    {
      id: 2,
      name: "Guest transport arrival window",
      detail: "Bengaluru Forum",
      owner: "Meera Shah",
      date: "28 min ago",
      status: "Monitoring",
      priority: "Medium",
    },
    {
      id: 3,
      name: "Final seating adjustment",
      detail: "Jaipur Wedding",
      owner: "Isha Shah",
      date: "1 hr ago",
      status: "Resolved",
      priority: "Low",
    },
  ],
  intelligence: [
    {
      id: 1,
      name: "Production spend trending 8% over estimate",
      detail: "Bengaluru Forum · Scenic vendor revision",
      owner: "Finance signal",
      date: "Today",
      status: "Review suggested",
      priority: "High confidence",
    },
    {
      id: 2,
      name: "Task handoff may affect load-in",
      detail: "Delhi Spring Utsav · 3 dependencies due",
      owner: "Schedule signal",
      date: "Next 48 hours",
      status: "Action suggested",
      priority: "Medium confidence",
    },
    {
      id: 3,
      name: "Venue hold expires this Friday",
      detail: "Mumbai Diwali Leadership Summit · 620 capacity",
      owner: "Venue signal",
      date: "Friday",
      status: "Review suggested",
      priority: "High confidence",
    },
  ],
  analytics: events.map((e, i) => ({
    id: i + 1,
    name: e.name,
    detail: e.type,
    owner: e.venue,
    date: e.date,
    status: e.status,
    priority: `${e.progress}% complete`,
  })),
  documents: [
    {
      id: 1,
      name: "Bengaluru Forum · Floor plan v4.pdf",
      detail: "Production · Bengaluru Forum",
      owner: "Meera Shah",
      date: "Oct 14, 2026",
      status: "Current",
      priority: "PDF · 4.2 MB",
    },
    {
      id: 2,
      name: "Catering agreement.pdf",
      detail: "Contract · Jaipur Wedding",
      owner: "Isha Shah",
      date: "Oct 13, 2026",
      status: "Review due",
      priority: "PDF · 820 KB",
    },
    {
      id: 3,
      name: "Brand partner asset guide.docx",
      detail: "Partnerships · Mumbai Diwali Summit",
      owner: "Arjun Patel",
      date: "Oct 12, 2026",
      status: "Current",
      priority: "DOCX · 1.1 MB",
    },
    {
      id: 4,
      name: "Safety & site plan.xlsx",
      detail: "Operations · Delhi Spring Utsav",
      owner: "Dev Shah",
      date: "Oct 11, 2026",
      status: "Current",
      priority: "XLSX · 640 KB",
    },
  ],
  settings: [
    {
      id: 1,
      name: "Meera Shah",
      detail: "Organization owner · Leadership",
      owner: "Owner",
      date: "Just now",
      status: "Active",
      priority: "Full access",
    },
    {
      id: 2,
      name: "Isha Shah",
      detail: "Event manager · Production",
      owner: "Manager",
      date: "12 min ago",
      status: "Active",
      priority: "Events & finance",
    },
    {
      id: 3,
      name: "Dev Shah",
      detail: "Operations lead · Technical",
      owner: "Operations",
      date: "48 min ago",
      status: "Active",
      priority: "Operations",
    },
    {
      id: 4,
      name: "Arjun Patel",
      detail: "Coordinator · Partnerships",
      owner: "Coordinator",
      date: "2 hrs ago",
      status: "Active",
      priority: "Events & sponsors",
    },
  ],
};
const summary: Record<string, [string, string, string][]> = {
  workshops: [
    ["Workshops", "3", "Sample programme"],
    ["Registrations", "91", "Of 156 available seats"],
    ["Open registration", "2", "1 workshop in draft"],
  ],
  planning: [
    ["Open tasks", "4", "Across 3 events"],
    ["In progress", "2", "Needs follow-through"],
    ["High priority", "2", "Review this week"],
  ],
  vendors: [
    ["Trusted partners", "5", "Sample directory"],
    ["Preferred", "2", "Approved partners"],
    ["Review due", "1", "Needs attention"],
  ],
  finance: [
    ["Portfolio budget", "₹9.42 Cr", "5 sample events"],
    ["Committed spend", "₹6.14 Cr", "65% utilized"],
    ["Pending approval", "₹18.4k", "3 requests · demo"],
  ],
  workforce: [
    ["Team members", "46", "Across 5 departments"],
    ["Shifts this week", "28", "4 events"],
    ["Open assignments", "6", "Need coverage"],
  ],
  sponsors: [
    ["Active partners", "18", "Across all events"],
    ["Committed value", "₹384.5k", "This season"],
    ["Deliverables due", "7", "Next 14 days"],
  ],
  venues: [
    ["Partner venues", "24", "Across 4 cities"],
    ["Resources tracked", "138", "Equipment & spaces"],
    ["Conflicts", "1", "Requires review"],
  ],
  "live-operations": [
    ["Live events", "2", "Operations active"],
    ["Open incidents", "3", "1 high priority"],
    ["Team check-ins", "86%", "On site · demo"],
  ],
  intelligence: [
    ["Signals this week", "8", "Illustrative data"],
    ["Budget watchlist", "2", "Across 5 events"],
    ["Dependencies", "5", "Next 7 days"],
  ],
  analytics: [
    ["Events delivered", "28", "This year · demo"],
    ["Avg. budget variance", "-3.1%", "Under budget · demo"],
    ["Guest satisfaction", "4.8 / 5", "Post-event average · demo"],
  ],
  documents: [
    ["Documents", "246", "Across all events · demo"],
    ["Awaiting review", "4", "Need attention"],
    ["Recently added", "12", "This month"],
  ],
  settings: [
    ["Team members", "24", "3 pending invites · demo"],
    ["Workspace plan", "Studio", "Prototype plan"],
    ["Access roles", "4", "Configurable roles"],
  ],
};
const titles: Record<string, string> = {
  workshops: "Workshops",
  planning: "Planning & Tasks",
  vendors: "Vendors",
  finance: "Finance",
  workforce: "Workforce",
  sponsors: "Sponsors",
  venues: "Venues & Resources",
  "live-operations": "Live Operations",
  intelligence: "AI Intelligence",
  analytics: "Analytics & Reports",
  documents: "Documents",
  settings: "Settings",
};
const columns: Record<string, string[]> = {
  workshops: [
    "Workshop",
    "Category / venue",
    "Organizer",
    "Date & schedule",
    "Status",
    "Registrations / capacity",
  ],
  planning: ["Task", "Event", "Owner", "Due", "Status", "Priority"],
  vendors: ["Vendor", "Category", "Contact", "Events", "Status", "Rating"],
  finance: ["Cost category", "Event", "Owner", "Updated", "Status", "Budget / actual"],
  workforce: ["Team member", "Assignment", "Department", "Next shift", "Status", "Availability"],
  sponsors: ["Partner", "Package / event", "Owner", "Deliverables", "Status", "Commitment"],
  venues: ["Venue / resource", "Type", "Event", "Date", "Status", "Capacity / note"],
  "live-operations": ["Incident / operation", "Event", "Owner", "Updated", "Status", "Priority"],
  intelligence: ["Signal", "Context", "Source", "Window", "Status", "Confidence"],
  analytics: ["Event", "Type", "Venue", "Date", "Status", "Progress"],
  documents: ["Document", "Category / event", "Owner", "Updated", "Status", "File"],
  settings: ["Team member", "Role / department", "Role", "Last active", "Status", "Access"],
};

function Pill({ children }: { children: string }) {
  const positive =
    /complete|confirmed|preferred|contracted|current|assigned|resolved|active|on track/i.test(
      children,
    );
  const warning = /risk|review|conflict|high|planning|progress|suggested/i.test(children);
  return (
    <Badge
      variant="outline"
      className={`whitespace-nowrap rounded-md px-2 py-0.5 text-[10px] font-medium ${positive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : warning ? "border-amber-200 bg-amber-50 text-amber-800" : "border-border bg-secondary/60 text-muted-foreground"}`}
    >
      {children}
    </Badge>
  );
}
function Panel({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={`rounded-xl border border-border/80 bg-card p-4 shadow-[0_2px_12px_rgba(38,32,24,0.035)] md:p-5 ${className}`}
    >
      {children}
    </section>
  );
}

export function ModuleWorkspace({
  module,
  search = "",
  organizationId,
  userId,
}: {
  module: string;
  search?: string;
  organizationId?: string;
  userId?: string;
}) {
  const [rows, setRows] = useState<Row[]>(() => seed[module] ?? []);
  const [filter, setFilter] = useState("All");
  const [view, setView] = useState(module === "planning" ? "Board" : "Table");
  const [dialog, setDialog] = useState(false);
  const [detail, setDetail] = useState<Row | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState({
    name: "",
    detail: "",
    owner: "",
    date: "",
    priority: "Medium",
    status: "In planning",
  });
  const [tab, setTab] = useState("Overview");
  const current = modules.find((m) => m.slug === module);

  useEffect(() => {
    setRows(seed[module] ?? []);
    setFilter("All");
    setView(module === "planning" ? "Board" : "Table");
    setDetail(null);
    setDialog(false);
    setEditingId(null);
    setTab("Overview");
    setDraft({
      name: "",
      detail: "",
      owner: "",
      date: "",
      priority: "Medium",
      status: module === "planning" ? "To do" : "In planning",
    });
  }, [module]);

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (filter === "All" || r.status === filter) &&
          `${r.name} ${r.detail} ${r.owner} ${r.status} ${r.priority}`
            .toLowerCase()
            .includes(search.toLowerCase()),
      ),
    [rows, filter, search],
  );

  if (!current || module === "overview" || module === "events")
    return (
      <div className="rounded-xl border border-dashed p-8 text-sm text-muted-foreground">
        Module not found.
      </div>
    );
  if (module === "planning")
    return organizationId && userId ? (
      <PlanningTasksWorkspace search={search} organizationId={organizationId} userId={userId} />
    ) : (
      <Panel>
        <p>Workspace context unavailable. Reload Utsav to open Planning & Tasks.</p>
      </Panel>
    );

  const addLabel =
    module === "planning"
      ? "task"
      : module === "workshops"
        ? "workshop"
        : module === "vendors"
          ? "vendor"
          : module === "documents"
            ? "document"
            : module === "workforce"
              ? "team assignment"
              : module === "sponsors"
                ? "sponsor"
                : module === "venues"
                  ? "venue or resource"
                  : module === "live-operations"
                    ? "operation"
                    : module === "intelligence"
                      ? "signal"
                      : module === "analytics"
                        ? "report record"
                        : "team member";
  const summaryCards = summary[module] ?? [];
  const visibleColumns = columns[module] ?? columns["planning"] ?? [];
  const rowCells = (r: Row) => [r.name, r.detail, r.owner, r.date, r.status, r.priority];

  const openCreate = () => {
    setEditingId(null);
    setDraft({
      name: "",
      detail: "",
      owner: "",
      date: "",
      priority: "Medium",
      status: module === "planning" ? "To do" : "In planning",
    });
    setDialog(true);
  };
  const openEdit = (row: Row) => {
    setEditingId(row.id);
    setDraft({
      name: row.name,
      detail: row.detail,
      owner: row.owner,
      date: row.date,
      priority: row.priority,
      status: row.status,
    });
    setDetail(null);
    setDialog(true);
  };
  const saveRecord = () => {
    if (!draft.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (editingId !== null) {
      setRows((prev) =>
        prev.map((r) => (r.id === editingId ? { ...r, ...draft, name: draft.name.trim() } : r)),
      );
      toast.success(`${current.label} record updated in this demo session`);
    } else {
      const item: Row = { id: Date.now(), ...draft, name: draft.name.trim() };
      setRows((prev) => [item, ...prev]);
      toast.success(`${current.label} record added in this demo session`);
    }
    setDialog(false);
    setEditingId(null);
  };
  const removeRecord = (row: Row) => {
    if (!window.confirm(`Delete "${row.name}" from this demo workspace?`)) return;
    setRows((prev) => prev.filter((r) => r.id !== row.id));
    setDetail(null);
    toast.success("Record deleted from this demo session");
  };
  const updateStatus = (row: Row, status: string) => {
    const updated = { ...row, status };
    setRows((prev) => prev.map((r) => (r.id === row.id ? updated : r)));
    setDetail(updated);
    toast.success("Status updated in this demo session");
  };
  const exportCsv = () => {
    const csvCell = (value: string) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const csv = [visibleColumns, ...filtered.map(rowCells)]
      .map((line) => line.map(csvCell).join(","))
      .join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `utsav-${module}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success(`Exported ${filtered.length} ${current.label.toLowerCase()} records`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Utsav · Workspace
          </p>
          <h1 className="text-[26px] font-semibold tracking-[-0.6px] md:text-[30px]">
            {titles[module] ?? current.label}
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] text-muted-foreground">
            {moduleDescriptions[module]}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" className="h-9 gap-2 text-xs" onClick={exportCsv}>
            <ArrowDownToLine className="h-3.5 w-3.5" />
            Export CSV
          </Button>
          <Button size="sm" className="h-9 gap-2 text-xs" onClick={openCreate}>
            <Plus className="h-3.5 w-3.5" />
            Add {addLabel}
          </Button>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summaryCards.map(([label, value, note], i) => (
          <Panel key={label}>
            <div className="flex items-start justify-between">
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <span className="rounded-lg bg-secondary p-2 text-muted-foreground">
                {
                  [
                    <Activity key="a" className="h-4 w-4" />,
                    <Wallet key="w" className="h-4 w-4" />,
                    <Users key="u" className="h-4 w-4" />,
                  ][i]
                }
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
              <strong className="text-[25px] font-semibold tracking-tight">{value}</strong>
              <span className="text-[10px] text-muted-foreground">{note}</span>
            </div>
          </Panel>
        ))}
      </div>
      {module === "planning" ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs value={view} onValueChange={setView}>
              <TabsList>
                <TabsTrigger value="Board">Board</TabsTrigger>
                <TabsTrigger value="List">List</TabsTrigger>
                <TabsTrigger value="Calendar">Calendar</TabsTrigger>
              </TabsList>
            </Tabs>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="h-9 w-36 text-xs">
                <Filter className="mr-2 h-3.5 w-3.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["All", ...Array.from(new Set(rows.map((r) => r.status)))].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === "All" ? "All statuses" : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {view === "Board" ? (
            <div className="grid gap-4 lg:grid-cols-3">
              {["To do", "In progress", "Done"].map((status) => (
                <Panel key={status} className="min-h-64 bg-secondary/25">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{status}</h3>
                    <Badge variant="secondary">
                      {filtered.filter((r) => r.status === status).length}
                    </Badge>
                  </div>
                  <div className="space-y-3">
                    {filtered
                      .filter((r) => r.status === status)
                      .map((r) => (
                        <button
                          key={r.id}
                          onClick={() => setDetail(r)}
                          className="w-full rounded-lg border border-border bg-card p-3 text-left transition hover:border-primary/50"
                        >
                          <p className="text-xs font-semibold leading-snug">{r.name}</p>
                          <p className="mt-1.5 text-[10px] text-muted-foreground">{r.detail}</p>
                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-[10px] text-muted-foreground">
                              {r.owner} · {r.date}
                            </span>
                            <Pill>{r.priority}</Pill>
                          </div>
                        </button>
                      ))}
                  </div>
                </Panel>
              ))}
            </div>
          ) : view === "Calendar" ? (
            <Panel>
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">November 2026 · Task calendar</h3>
                <span className="text-[10px] text-muted-foreground">Task due dates</span>
              </div>
              <div className="grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-border bg-border">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div
                    key={day}
                    className="min-h-8 bg-secondary/70 p-2 text-[10px] text-muted-foreground"
                  >
                    {day}
                  </div>
                ))}
                {calendarCells(filtered).map((cell, i) => (
                  <div
                    key={i}
                    className={`min-h-20 bg-card p-2 max-sm:min-h-16 ${cell ? "" : "bg-secondary/30"}`}
                  >
                    {cell && (
                      <>
                        <span className="text-[10px] text-muted-foreground">{cell.day}</span>
                        <div className="mt-1 space-y-1">
                          {cell.tasks.map((task) => (
                            <button
                              key={task.id}
                              onClick={() => setDetail(task)}
                              className="block w-full truncate rounded bg-primary/10 px-1.5 py-1 text-left text-[9px] text-primary hover:bg-primary/15"
                              title={task.name}
                            >
                              {task.name}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          ) : (
            <Table
              headers={visibleColumns}
              rows={filtered.map(rowCells)}
              onSelect={(i) => setDetail(filtered[i] ?? null)}
            />
          )}
        </>
      ) : (
        <>
          {(module === "finance" || module === "analytics") && (
            <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
              <Panel>
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Portfolio spend trend</h3>
                  <Badge variant="outline">Illustrative data</Badge>
                </div>
                <div className="h-[230px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={budgetSeries}>
                      <defs>
                        <linearGradient id="moduleSpend" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-primary)" stopOpacity={0.22} />
                          <stop offset="100%" stopColor="var(--color-primary)" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="var(--color-border)" vertical={false} />
                      <XAxis dataKey="month" tickLine={false} axisLine={false} />
                      <YAxis tickLine={false} axisLine={false} />
                      <Tooltip />
                      <Area
                        dataKey="actual"
                        name="Actual"
                        stroke="var(--color-primary)"
                        fill="url(#moduleSpend)"
                        strokeWidth={2}
                      />
                      <Area
                        dataKey="planned"
                        name="Planned"
                        stroke="var(--color-chart-3)"
                        fill="transparent"
                        strokeWidth={1.5}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </Panel>
              <Panel>
                <h3 className="mb-4 text-sm font-semibold">Allocation by category</h3>
                <div className="space-y-5">
                  {[
                    ["Venue & site", 82, "₹184,200"],
                    ["Production", 68, "₹156,400"],
                    ["Food & beverage", 55, "₹118,600"],
                    ["Travel & staffing", 38, "₹74,300"],
                  ].map(([name, pct, amount]) => (
                    <div key={String(name)}>
                      <div className="mb-1.5 flex justify-between text-[11px]">
                        <span>{name}</span>
                        <span className="text-muted-foreground">{amount}</span>
                      </div>
                      <Progress value={Number(pct)} className="h-1.5" />
                    </div>
                  ))}
                </div>
              </Panel>
            </div>
          )}
          {module === "intelligence" && (
            <Panel className="border-primary/20 bg-primary/[0.035]">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="h-4 w-4 text-primary" />
                Portfolio brief <Badge variant="outline">Demo AI</Badge>
              </div>
              <p className="mt-3 max-w-3xl text-xs leading-relaxed text-muted-foreground">
                Across the sample portfolio, two budgets are trending above early estimates. Three
                production tasks need an owner this week, and one venue hold is approaching its
                review date. These are illustrative signals, not live AI analysis.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                {[
                  "Review revised scenic estimate",
                  "Confirm festival load-in crew",
                  "Extend Jio World Convention Centre venue hold",
                ].map((s, i) => (
                  <div key={s} className="rounded-lg border border-border bg-card p-3">
                    <span className="text-[10px] text-muted-foreground">
                      Suggested check 0{i + 1}
                    </span>
                    <p className="mt-1 text-xs font-medium">{s}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}
          {module === "live-operations" && (
            <Panel>
              <div className="mb-4 flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                <h3 className="text-sm font-semibold">Operations pulse</h3>
                <span className="ml-auto text-[10px] text-muted-foreground">
                  Simulated live view
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  ["Crew check-ins", "86%"],
                  ["Open incidents", "03"],
                  ["Radio channels", "08 active"],
                ].map(([a, b]) => (
                  <div key={a} className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-[10px] text-muted-foreground">{a}</p>
                    <p className="mt-1 text-xl font-semibold">{b}</p>
                  </div>
                ))}
              </div>
            </Panel>
          )}
          {module === "documents" && (
            <Panel>
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-sm font-semibold">Document library</h3>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    File selection is a prototype interaction; uploads are not stored on a server.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium hover:bg-secondary">
                  <Plus className="h-3.5 w-3.5" />
                  Choose file
                  <input
                    type="file"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.currentTarget.files?.[0];
                      if (file) {
                        setDraft((p) => ({
                          ...p,
                          name: file.name,
                          detail: "Uploaded in demo session",
                          priority: `${(file.size / 1024 / 1024).toFixed(2)} MB`,
                        }));
                        setDialog(true);
                      }
                      e.currentTarget.value = "";
                    }}
                  />
                </label>
              </div>
            </Panel>
          )}
          {module === "settings" && (
            <Panel>
              <div className="mb-4 flex flex-wrap gap-2">
                <Tabs value={tab} onValueChange={setTab}>
                  <TabsList>
                    {["Overview", "Team", "Roles", "Notifications"].map((t) => (
                      <TabsTrigger key={t} value={t}>
                        {t}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </Tabs>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(tab === "Overview"
                  ? [
                      ["Organization name", "Ahmedabad Cultural Collective"],
                      ["Workspace plan", "Studio · Demo"],
                      ["Default timezone", "Asia/Kolkata"],
                      ["Date format", "DD MMM YYYY"],
                    ]
                  : tab === "Team"
                    ? [
                        ["Active members", "24"],
                        ["Pending invitations", "3"],
                        ["Departments", "5"],
                        ["Guest collaborators", "8"],
                      ]
                    : tab === "Roles"
                      ? [
                          ["Owner", "Full workspace control"],
                          ["Administrator", "Manage settings and members"],
                          ["Manager", "Manage assigned events"],
                          ["Coordinator", "Assigned operational access"],
                        ]
                      : [
                          ["Task reminders", "Enabled · Demo"],
                          ["Budget approvals", "Enabled · Demo"],
                          ["Daily digest", "Disabled · Demo"],
                          ["Incident alerts", "Enabled · Demo"],
                        ]
                ).map(([a, b]) => (
                  <div key={a} className="rounded-lg border border-border p-3">
                    <p className="text-[10px] text-muted-foreground">{a}</p>
                    <p className="mt-1 text-xs font-semibold">{b}</p>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-[10px] text-muted-foreground">
                Settings are local prototype controls only; no access policy or account setting is
                changed.
              </p>
            </Panel>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold">
                {module === "documents"
                  ? "Recent files"
                  : module === "vendors"
                    ? "Partner directory"
                    : module === "workforce"
                      ? "Team assignments"
                      : module === "sponsors"
                        ? "Partnership portfolio"
                        : module === "venues"
                          ? "Venue & resource register"
                          : module === "intelligence"
                            ? "Signals to review"
                            : module === "analytics"
                              ? "Event performance"
                              : module === "settings"
                                ? "Workspace members"
                                : module === "finance"
                                  ? "Budget line items"
                                  : "Operations log"}
              </h3>
              <p className="mt-1 text-[10px] text-muted-foreground">
                {filtered.length} records · Sample workspace data
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Select value={filter} onValueChange={setFilter}>
                <SelectTrigger className="h-9 w-36 text-xs">
                  <SelectValue placeholder="Filter status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All statuses</SelectItem>
                  {Array.from(new Set(rows.map((r) => r.status))).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Table
            headers={visibleColumns}
            rows={filtered.map(rowCells)}
            onSelect={(i) => setDetail(filtered[i] ?? null)}
          />
        </>
      )}
      <p className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5" />
        Prototype mode · Changes are held in local page state and reset on refresh. No backend
        persistence.
      </p>
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{editingId === null ? `Add ${addLabel}` : `Edit ${addLabel}`}</DialogTitle>
            <DialogDescription>
              Changes apply to this demo session only and reset on refresh.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <Field
              label="Name"
              value={draft.name}
              onChange={(v) => setDraft((p) => ({ ...p, name: v }))}
              placeholder={`Enter ${addLabel} name`}
            />
            <Field
              label="Event / details"
              value={draft.detail}
              onChange={(v) => setDraft((p) => ({ ...p, detail: v }))}
              placeholder="Related event or context"
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Owner / contact"
                value={draft.owner}
                onChange={(v) => setDraft((p) => ({ ...p, owner: v }))}
                placeholder="Assign an owner"
              />
              <Field
                label="Date / timing"
                value={draft.date}
                onChange={(v) => setDraft((p) => ({ ...p, date: v }))}
                placeholder="Date or timing"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Status</label>
                <Select
                  value={draft.status}
                  onValueChange={(v) => setDraft((p) => ({ ...p, status: v }))}
                >
                  <SelectTrigger aria-label="Record status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(
                      new Set([
                        draft.status,
                        "To do",
                        "In progress",
                        "Done",
                        "On track",
                        "Review due",
                        "Confirmed",
                        "Active",
                        "Complete",
                        "Resolved",
                        "Monitoring",
                        "In planning",
                        "Conflict",
                        "Current",
                        "Assigned",
                        "Preferred",
                        "Contracted",
                        "At risk",
                      ]),
                    ).map((v) => (
                      <SelectItem key={v} value={v}>
                        {v}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Priority / value</label>
                <Select
                  value={draft.priority}
                  onValueChange={(v) => setDraft((p) => ({ ...p, priority: v }))}
                >
                  <SelectTrigger aria-label="Record priority or value">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(new Set([draft.priority, "Low", "Medium", "High", "Critical"])).map(
                      (v) => (
                        <SelectItem key={v} value={v}>
                          {v}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>
              Cancel
            </Button>
            <Button onClick={saveRecord}>
              {editingId === null ? "Create record" : "Save changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{detail?.name}</DialogTitle>
            <DialogDescription>{detail?.detail}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 py-2">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Owner / contact", detail.owner],
                  ["Date / timing", detail.date],
                  ["Priority / value", detail.priority],
                  ["Current status", detail.status],
                ].map(([a, b]) => (
                  <div key={a} className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-[10px] text-muted-foreground">{a}</p>
                    <p className="mt-1 text-xs font-semibold">{b}</p>
                  </div>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Update status</label>
                <Select value={detail.status} onValueChange={(v) => updateStatus(detail, v)}>
                  <SelectTrigger aria-label="Update record status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Array.from(
                      new Set([
                        detail.status,
                        "To do",
                        "In progress",
                        "Done",
                        "On track",
                        "Review due",
                        "Confirmed",
                        "Active",
                        "Complete",
                        "Resolved",
                        "Monitoring",
                        "In planning",
                        "Conflict",
                        "Current",
                        "Assigned",
                        "Preferred",
                        "Contracted",
                        "At risk",
                      ]),
                    ).map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="destructive" onClick={() => detail && removeRecord(detail)}>
              Delete
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDetail(null)}>
                Close
              </Button>
              <Button onClick={() => detail && openEdit(detail)}>Edit record</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

type PlanningTask = {
  id: string;
  eventId: string;
  title: string;
  description: string | null;
  status: "TODO" | "IN_PROGRESS" | "BLOCKED" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  dueAt: string | null;
  event: { name: string };
  assignee: { id: string; name: string; email: string } | null;
};

type PlanningEvent = { id: string; name: string };

const taskStatusLabel: Record<PlanningTask["status"], string> = {
  TODO: "To do",
  IN_PROGRESS: "In progress",
  BLOCKED: "Blocked",
  DONE: "Done",
};
const taskPriorityLabel: Record<PlanningTask["priority"], string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};
const taskStatusValue: Record<string, PlanningTask["status"]> = {
  "To do": "TODO",
  "In progress": "IN_PROGRESS",
  Blocked: "BLOCKED",
  Done: "DONE",
};

function PlanningTasksWorkspace({
  search = "",
  organizationId,
  userId,
}: {
  search?: string;
  organizationId: string;
  userId: string;
}) {
  const queryClient = useQueryClient();
  const tasksQuery = useQuery({
    queryKey: workspaceQueryKeys.tasks(organizationId, userId),
    queryFn: () => listOrganizationTasks(),
    staleTime: 30_000,
  });
  const eventsQuery = useQuery({
    queryKey: workspaceQueryKeys.events(organizationId, userId),
    queryFn: () => listOrganizationEvents(),
    staleTime: 30_000,
  });
  const assigneesQuery = useQuery({
    queryKey: workspaceQueryKeys.assignees(organizationId, userId),
    queryFn: () => listTaskAssignees(),
    staleTime: 30_000,
  });
  const tasks: PlanningTask[] = tasksQuery.data ?? [];
  const events = useMemo<PlanningEvent[]>(
    () => (eventsQuery.data ?? []).map(({ id, name }) => ({ id, name })),
    [eventsQuery.data],
  );
  const assignees = assigneesQuery.data ?? [];
  const loading = tasksQuery.isPending || eventsQuery.isPending || assigneesQuery.isPending;
  const loadError =
    [tasksQuery, eventsQuery, assigneesQuery].find((q) => q.isError)?.error?.message ?? "";
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [view, setView] = useState("Board");
  const [filter, setFilter] = useState("All");
  const [dialog, setDialog] = useState(false);
  const [editing, setEditing] = useState<PlanningTask | null>(null);
  const [detail, setDetail] = useState<PlanningTask | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    description: "",
    eventId: "",
    dueDate: "",
    assigneeId: "",
    status: "TODO" as PlanningTask["status"],
    priority: "MEDIUM" as PlanningTask["priority"],
  });

  const load = async () => {
    await queryClient.invalidateQueries({ queryKey: workspaceQueryKeys.tenant(organizationId) });
  };
  const retryLoading = () => {
    void Promise.all([tasksQuery.refetch(), eventsQuery.refetch(), assigneesQuery.refetch()]);
  };

  const filtered = useMemo(
    () =>
      tasks.filter((task) => {
        const statusMatch = filter === "All" || taskStatusLabel[task.status] === filter;
        const haystack =
          `${task.title} ${task.description ?? ""} ${task.event.name} ${task.assignee?.name ?? ""} ${taskStatusLabel[task.status]} ${taskPriorityLabel[task.priority]}`.toLowerCase();
        return statusMatch && haystack.includes(search.toLowerCase());
      }),
    [tasks, filter, search],
  );

  const openCreate = () => {
    setEditing(null);
    setDraft({
      title: "",
      description: "",
      eventId: events[0]?.id ?? "",
      dueDate: "",
      assigneeId: "",
      status: "TODO",
      priority: "MEDIUM",
    });
    setDialog(true);
  };

  const openEdit = (task: PlanningTask) => {
    setEditing(task);
    setDraft({
      title: task.title,
      description: task.description ?? "",
      eventId: task.eventId,
      assigneeId: task.assignee?.id ?? "",
      dueDate: task.dueAt ? task.dueAt.slice(0, 10) : "",
      status: task.status,
      priority: task.priority,
    });
    setDetail(null);
    setDialog(true);
  };

  const save = async () => {
    if (draft.title.trim().length < 2) {
      toast.error("Task title must contain at least 2 characters.");
      return;
    }
    if (!draft.eventId) {
      toast.error("Select an event before creating a task.");
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const dueAt = draft.dueDate ? new Date(`${draft.dueDate}T23:59:00+05:30`) : undefined;
      if (editing) {
        await updateOrganizationTask({
          data: {
            id: editing.id,
            title: draft.title.trim(),
            description: draft.description.trim() || null,
            status: draft.status,
            priority: draft.priority,
            assigneeId: draft.assigneeId || null,
            dueAt: dueAt ?? null,
          },
        });
        toast.success("Task updated.");
      } else {
        await createOrganizationTask({
          data: {
            eventId: draft.eventId,
            title: draft.title.trim(),
            description: draft.description.trim() || undefined,
            status: draft.status,
            priority: draft.priority,
            assigneeId: draft.assigneeId || null,
            dueAt,
          },
        });
        toast.success("Task created.");
      }
      setDialog(false);
      setEditing(null);
      await load();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save task.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const changeStatus = async (task: PlanningTask, status: PlanningTask["status"]) => {
    try {
      await updateOrganizationTask({ data: { id: task.id, status } });
      setDetail(null);
      await load();
      toast.success("Task status updated.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update task.");
    }
  };

  const remove = async (task: PlanningTask) => {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    try {
      await deleteOrganizationTask({ data: { id: task.id } });
      setDetail(null);
      await load();
      toast.success("Task deleted.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not delete task.");
    }
  };

  const counts = {
    open: tasks.filter((task) => task.status !== "DONE").length,
    progress: tasks.filter((task) => task.status === "IN_PROGRESS").length,
    priority: tasks.filter((task) => task.priority === "HIGH" || task.priority === "URGENT").length,
  };

  const dateLabel = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat("en-IN", {
          day: "2-digit",
          month: "short",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        }).format(new Date(value))
      : "No due date";

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Utsav · Workspace
          </p>
          <h1 className="text-[26px] font-semibold tracking-[-0.6px] md:text-[30px]">
            Planning & Tasks
          </h1>
          <p className="mt-1.5 max-w-2xl text-[13px] text-muted-foreground">
            Create, assign and track operational work across your events.
          </p>
        </div>
        <Button
          size="sm"
          className="h-9 gap-2 text-xs"
          onClick={openCreate}
          disabled={!events.length}
        >
          <Plus className="h-3.5 w-3.5" />
          Add task
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          ["Open tasks", String(counts.open), "Not yet completed"],
          ["In progress", String(counts.progress), "Currently being worked on"],
          ["High priority", String(counts.priority), "High or urgent priority"],
        ].map(([label, value, note], i) => (
          <Panel key={label}>
            <div className="flex items-start justify-between">
              <p className="text-[11px] text-muted-foreground">{label}</p>
              <span className="rounded-lg bg-secondary p-2 text-muted-foreground">
                {
                  [
                    <Activity key="a" className="h-4 w-4" />,
                    <Wallet key="w" className="h-4 w-4" />,
                    <Users key="u" className="h-4 w-4" />,
                  ][i]
                }
              </span>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
              <strong className="text-[25px] font-semibold tracking-tight">{value}</strong>
              <span className="text-[10px] text-muted-foreground">{note}</span>
            </div>
          </Panel>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs value={view} onValueChange={setView}>
          <TabsList>
            <TabsTrigger value="Board">Board</TabsTrigger>
            <TabsTrigger value="List">List</TabsTrigger>
          </TabsList>
        </Tabs>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="h-9 w-40 text-xs">
            <Filter className="mr-2 h-3.5 w-3.5" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {["All", "To do", "In progress", "Blocked", "Done"].map((status) => (
              <SelectItem key={status} value={status}>
                {status === "All" ? "All statuses" : status}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <Panel>
          <p className="py-8 text-center text-xs text-muted-foreground">
            Loading tasks from database…
          </p>
        </Panel>
      ) : loadError ? (
        <Panel>
          <p className="text-sm font-medium text-destructive">Could not load tasks</p>
          <p className="mt-1 text-xs text-muted-foreground">{loadError}</p>
          <Button className="mt-3" size="sm" variant="outline" onClick={retryLoading}>
            Retry
          </Button>
        </Panel>
      ) : !events.length ? (
        <Panel>
          <p className="py-6 text-center text-sm font-medium">Create an event first</p>
          <p className="text-center text-xs text-muted-foreground">
            Every task must belong to an event in your organization.
          </p>
        </Panel>
      ) : view === "Board" ? (
        <div className="grid gap-4 lg:grid-cols-4">
          {(["TODO", "IN_PROGRESS", "BLOCKED", "DONE"] as const).map((status) => (
            <Panel key={status} className="min-h-64 bg-secondary/25">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold">{taskStatusLabel[status]}</h3>
                <Badge variant="secondary">
                  {filtered.filter((task) => task.status === status).length}
                </Badge>
              </div>
              <div className="space-y-3">
                {filtered
                  .filter((task) => task.status === status)
                  .map((task) => (
                    <button
                      key={task.id}
                      onClick={() => setDetail(task)}
                      className="w-full rounded-lg border border-border bg-card p-3 text-left transition hover:border-primary/50"
                    >
                      <p className="text-xs font-semibold leading-snug">{task.title}</p>
                      <p className="mt-1.5 text-[10px] text-muted-foreground">{task.event.name}</p>
                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-muted-foreground">
                          {task.assignee?.name ?? "Unassigned"} · {dateLabel(task.dueAt)}
                        </span>
                        <Pill>{taskPriorityLabel[task.priority]}</Pill>
                      </div>
                    </button>
                  ))}
              </div>
            </Panel>
          ))}
        </div>
      ) : (
        <Table
          headers={["Task", "Event", "Assignee", "Due date", "Status", "Priority"]}
          rows={filtered.map((task) => [
            task.title,
            task.event.name,
            task.assignee?.name ?? "Unassigned",
            dateLabel(task.dueAt),
            taskStatusLabel[task.status],
            taskPriorityLabel[task.priority],
          ])}
          onSelect={(index) => setDetail(filtered[index] ?? null)}
        />
      )}

      <p className="flex items-center gap-2 text-[10px] text-muted-foreground">
        <AlertTriangle className="h-3.5 w-3.5" />
        Tasks are stored in your organization database. Assignee selection will be connected with
        the team directory in a later step.
      </p>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="sm:max-w-[520px]">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit task" : "Create task"}</DialogTitle>
            <DialogDescription>
              Task data is saved to the selected event in your organization.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <Field
              label="Task title"
              value={draft.title}
              onChange={(v) => setDraft((p) => ({ ...p, title: v }))}
              placeholder="e.g. Confirm stage production"
            />
            <Field
              label="Description"
              value={draft.description}
              onChange={(v) => setDraft((p) => ({ ...p, description: v }))}
              placeholder="Add task details"
            />
            <div>
              <label className="mb-1 block text-[11px] font-medium">Related event</label>
              <Select
                value={draft.eventId}
                onValueChange={(v) => setDraft((p) => ({ ...p, eventId: v }))}
                disabled={!!editing}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select an event" />
                </SelectTrigger>
                <SelectContent>
                  {events.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <label className="block text-xs font-medium">
              Assignee
              <select
                className="block w-full mt-1 h-9 rounded-md border bg-background px-3"
                value={draft.assigneeId}
                onChange={(e) => setDraft((p) => ({ ...p, assigneeId: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium">Due date</label>
                <Input
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => setDraft((p) => ({ ...p, dueDate: e.target.value }))}
                  className="h-9 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Status</label>
                <Select
                  value={draft.status}
                  onValueChange={(v) =>
                    setDraft((p) => ({ ...p, status: v as PlanningTask["status"] }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(taskStatusLabel).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium">Priority</label>
              <Select
                value={draft.priority}
                onValueChange={(v) =>
                  setDraft((p) => ({ ...p, priority: v as PlanningTask["priority"] }))
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(taskPriorityLabel).map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? "Saving…" : editing ? "Save changes" : "Create task"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{detail?.title}</DialogTitle>
            <DialogDescription>{detail?.event.name}</DialogDescription>
          </DialogHeader>
          {detail && (
            <div className="space-y-3 py-2">
              <p className="text-xs text-muted-foreground">
                {detail.description || "No description added."}
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Assignee", detail.assignee?.name ?? "Unassigned"],
                  ["Due date", dateLabel(detail.dueAt)],
                  ["Priority", taskPriorityLabel[detail.priority]],
                  ["Status", taskStatusLabel[detail.status]],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg bg-secondary/60 p-3">
                    <p className="text-[10px] text-muted-foreground">{label}</p>
                    <p className="mt-1 text-xs font-semibold">{value}</p>
                  </div>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium">Update status</label>
                <Select
                  value={detail.status}
                  onValueChange={(value) =>
                    void changeStatus(detail, value as PlanningTask["status"])
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(taskStatusLabel).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
            <Button variant="destructive" onClick={() => detail && void remove(detail)}>
              Delete task
            </Button>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDetail(null)}>
                Close
              </Button>
              <Button onClick={() => detail && openEdit(detail)}>Edit task</Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function calendarCells(rows: Row[]) {
  const year = 2026;
  const month = 10;
  const firstWeekday = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cellCount = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;
  return Array.from({ length: cellCount }, (_, index) => {
    const day = index - firstWeekday + 1;
    if (day < 1 || day > daysInMonth) return null;
    const dueTasks = rows.filter((row) => {
      const parsed = new Date(`${row.date}, ${year}`);
      return (
        !Number.isNaN(parsed.getTime()) && parsed.getMonth() === month && parsed.getDate() === day
      );
    });
    return { day, tasks: dueTasks };
  });
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  const inputId = useId();
  return (
    <div>
      <label htmlFor={inputId} className="mb-1 block text-[11px] font-medium">
        {label}
      </label>
      <Input
        id={inputId}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-9 text-xs"
      />
    </div>
  );
}
function Table({
  headers,
  rows,
  onSelect,
}: {
  headers: string[];
  rows: string[][];
  onSelect: (index: number) => void;
}) {
  return (
    <div className="w-full overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[760px] border-collapse text-left">
        <thead>
          <tr className="bg-secondary/65">
            {headers.map((h) => (
              <th
                key={h}
                className="px-3 py-3 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={`${r[0]}-${i}`}
              tabIndex={0}
              aria-label={`Open ${r[0]} details`}
              onClick={() => onSelect(i)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(i);
                }
              }}
              className="cursor-pointer border-t border-border/70 transition hover:bg-secondary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              {r.map((c, j) => (
                <td
                  key={j}
                  className={`px-3 py-3.5 text-[11px] ${j === 0 ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                >
                  {j === 4 ? <Pill>{c}</Pill> : c}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td
                colSpan={headers.length}
                className="px-4 py-12 text-center text-xs text-muted-foreground"
              >
                No records match your search or filters.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
