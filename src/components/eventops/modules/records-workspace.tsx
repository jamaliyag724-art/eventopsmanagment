import { useEffect, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowDownToLine,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Pencil,
  Trash2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  recordDefinitions,
  moduleResources,
  prettyStatus,
  csvCell,
  type ResourceKey,
  type RecordField,
  type RecordRow,
} from "@/lib/records.config";
import { listRecords, listRecordOptions, saveRecord, removeRecord } from "@/lib/records.functions";
import { modules, moduleDescriptions } from "../data";

const cover: Record<string, string> = {
  Conference: "conference",
  Wedding: "wedding",
  Festival: "festival",
  "Public festival": "navratri-garba",
  Exhibition: "exhibition",
  "Gala dinner": "wedding",
  "Corporate event": "diwali-leadership",
};

export function RecordsWorkspace({
  module,
  search,
  organizationId,
  userId,
}: {
  module: string;
  search: string;
  organizationId: string;
  userId: string;
}) {
  const keys = moduleResources[module] ?? [];
  const [resource, setResource] = useState<ResourceKey>(keys[0] ?? "events");
  useEffect(() => {
    setResource(keys[0] ?? "events");
  }, [module]);
  const label = modules.find((m) => m.slug === module)?.label ?? "Workspace";
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap justify-between gap-3 items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{label}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{moduleDescriptions[module]}</p>
        </div>
        <Badge variant="outline" className="bg-card text-emerald-700 border-emerald-200">
          Workspace records
        </Badge>
      </div>
      {keys.length > 1 && (
        <nav
          aria-label={label + " sections"}
          className="flex flex-wrap gap-2 rounded-xl border bg-card p-2"
        >
          {keys.map((k) => (
            <Button
              key={k}
              size="sm"
              variant={resource === k ? "default" : "ghost"}
              onClick={() => setResource(k)}
            >
              {recordDefinitions[k].label}
            </Button>
          ))}
        </nav>
      )}
      {keys.length ? (
        <RecordTable
          key={resource}
          resource={resource}
          search={search}
          organizationId={organizationId}
          userId={userId}
        />
      ) : (
        <p>Module unavailable.</p>
      )}
    </section>
  );
}
function blank(fields: RecordField[]) {
  return Object.fromEntries(fields.map((field) => [field.key, field.options?.[0] ?? ""]));
}
function download(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function RecordTable({
  resource,
  search,
  organizationId,
  userId,
}: {
  resource: ResourceKey;
  search: string;
  organizationId: string;
  userId: string;
}) {
  const definition = recordDefinitions[resource];
  const fields: RecordField[] = definition.fields;
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState(search),
    [draft, setDraft] = useState<Record<string, string>>({}),
    [editing, setEditing] = useState<string | undefined>(),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false);
  const [layout, setLayout] = useState<"table" | "cards">(
    resource === "events" ? "cards" : "table",
  );
  const queryClient = useQueryClient();
  useEffect(() => {
    setPage(0);
    const timer = setTimeout(() => setFilter(search), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useQuery({
    queryKey: ["tenant", organizationId, userId, "records", resource, page, filter],
    queryFn: () => listRecords({ data: { resource, page, search: filter } }),
    staleTime: 20000,
  });
  const options = useQuery({
    queryKey: ["tenant", organizationId, userId, "options"],
    queryFn: () => listRecordOptions(),
    staleTime: 20000,
  });
  const result = query.data;
  const choices = options.data as Record<string, { id: string; name: string }[]> | undefined;
  const valueLabel = (field: RecordField, value: string) => {
    if (!value) return "—";
    if (field.type === "link")
      return choices?.[field.source ?? ""]?.find((x) => x.id === value)?.name ?? "Linked record";
    if (field.type === "money")
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(Number(value));
    if (field.type === "select") return prettyStatus(value);
    return field.type === "datetime" ? value.replace("T", " · ") : value;
  };
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ["tenant", organizationId] });
  };
  const start = (item?: RecordRow) => {
    setEditing(item?.id);
    setDraft(item ? { ...item.values } : blank(fields));
    setOpen(true);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await saveRecord({ data: { resource, id: editing, values: draft } });
      setOpen(false);
      await refresh();
      toast.success("Record saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to save record.");
    } finally {
      setBusy(false);
    }
  };
  const remove = async (item: RecordRow) => {
    if (
      !window.confirm(
        resource === "events"
          ? "Cancel this event? Its related records will be preserved."
          : "Remove this record? Linked records may prevent deletion.",
      )
    )
      return;
    setBusy(true);
    try {
      await removeRecord({ data: { resource, id: item.id } });
      await refresh();
      toast.success(resource === "events" ? "Event cancelled." : "Record removed.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to remove record.");
    } finally {
      setBusy(false);
    }
  };
  const columns = fields.slice(0, 6);
  const rowActions = (item: RecordRow) => (
    <div className="flex gap-1 justify-end">
      <Button variant="outline" size="sm" onClick={() => start(item)} disabled={busy}>
        <Pencil className="h-3.5 w-3.5" />
        {result?.canWrite ? "Edit" : "Details"}
      </Button>
      {result?.canDelete && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={resource === "events" ? "Cancel event" : "Remove record"}
          disabled={busy}
          onClick={() => void remove(item)}
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      )}
    </div>
  );
  const exportPage = () =>
    download(
      "utsav-" + resource + ".csv",
      [
        fields.map((f) => csvCell(f.label)).join(","),
        ...(result?.records ?? []).map((r) =>
          fields.map((f) => csvCell(valueLabel(f, r.values[f.key] ?? ""))).join(","),
        ),
      ].join("\r\n"),
    );
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs text-muted-foreground">Matching records</p>
          <p className="mt-2 text-3xl font-semibold">{result?.total ?? "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs text-muted-foreground">On this page</p>
          <p className="mt-2 text-3xl font-semibold">{result?.records.length ?? "—"}</p>
        </div>
        <div className="rounded-xl border bg-card p-5">
          <p className="text-xs text-muted-foreground">Access</p>
          <p className="mt-2 text-lg font-semibold">
            {result?.canWrite ? "Manage records" : "Read only"}
          </p>
        </div>
      </div>
      <div className="rounded-2xl border bg-card p-4 md:p-5 shadow-sm">
        <div className="flex flex-wrap gap-2 items-center justify-between">
          <div>
            <h2 className="font-semibold">{definition.label}</h2>
            <p className="text-xs text-muted-foreground mt-1">
              Changes are saved to your organization's database.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {resource === "events" && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setLayout(layout === "cards" ? "table" : "cards")}
              >
                {layout === "cards" ? "List view" : "Card view"}
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => void query.refetch()}
              aria-label="Refresh records"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={!result?.records.length}
              onClick={exportPage}
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Export page
            </Button>
            {result?.canWrite && (
              <Button size="sm" onClick={() => start()}>
                <Plus className="h-4 w-4" />
                New record
              </Button>
            )}
          </div>
        </div>
        {query.isPending ? (
          <div className="py-16 text-center text-sm text-muted-foreground">Loading records…</div>
        ) : query.isError ? (
          <div className="py-12 text-center">
            <p className="text-sm">{query.error.message}</p>
            <Button className="mt-3" variant="outline" onClick={() => void query.refetch()}>
              Retry
            </Button>
          </div>
        ) : !result?.records.length ? (
          <div className="flex flex-col items-center gap-3 py-16 text-center">
            <Search className="h-8 w-8 text-muted-foreground" />
            <p className="font-semibold">No records yet</p>
            <p className="text-sm text-muted-foreground">
              Add your first record or clear the search.
            </p>
            {result?.canWrite && <Button onClick={() => start()}>Create record</Button>}
          </div>
        ) : layout === "cards" ? (
          <div className="grid gap-4 mt-5 sm:grid-cols-2 xl:grid-cols-3">
            {result.records.map((item) => (
              <article key={item.id} className="overflow-hidden rounded-xl border bg-background">
                <img
                  className="h-40 w-full object-cover"
                  src={
                    "/utsav-" + (cover[item.values["eventType"] ?? ""] ?? "conference") + ".webp"
                  }
                  alt={item.values["name"] ?? "Event"}
                  loading="lazy"
                />
                <div className="p-4 space-y-3">
                  <Badge variant="secondary">{prettyStatus(item.values["status"] ?? "")}</Badge>
                  <h3 className="font-semibold text-lg">{item.values["name"]}</h3>
                  <div className="flex gap-2 items-center text-xs text-muted-foreground">
                    <CalendarDays className="h-4 w-4" />
                    {item.values["startAt"]} · {item.values["city"]}
                  </div>
                  <p className="text-sm">
                    {item.values["budget"]
                      ? "₹" + Number(item.values["budget"]).toLocaleString("en-IN")
                      : "No budget set"}
                  </p>
                  {rowActions(item)}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full text-left min-w-[650px] text-sm">
              <thead className="bg-secondary">
                <tr>
                  {columns.map((f) => (
                    <th key={f.key} className="px-4 py-3 font-medium text-xs">
                      {f.label}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {result.records.map((item) => (
                  <tr className="border-t hover:bg-secondary/40" key={item.id}>
                    {columns.map((f) => (
                      <td
                        key={f.key}
                        className="px-4 py-3 max-w-48 truncate"
                        title={valueLabel(f, item.values[f.key] ?? "")}
                      >
                        {f.key === "status" ? (
                          <Badge variant="secondary">
                            {valueLabel(f, item.values[f.key] ?? "")}
                          </Badge>
                        ) : (
                          valueLabel(f, item.values[f.key] ?? "")
                        )}
                      </td>
                    ))}
                    <td className="px-4 py-3">{rowActions(item)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between mt-4 text-xs text-muted-foreground">
          <span>
            Page {page + 1} / {Math.max(1, Math.ceil((result?.total ?? 0) / 50))}
          </span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page === 0 || query.isFetching}
              onClick={() => setPage((p) => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={(page + 1) * 50 >= (result?.total ?? 0) || query.isFetching}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
      <Dialog open={open} onOpenChange={(v) => !busy && setOpen(v)}>
        <DialogContent className="sm:max-w-[660px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing ? (result?.canWrite ? "Edit record" : "Record details") : "New record"} ·{" "}
              {definition.label}
            </DialogTitle>
            <DialogDescription>
              Records are stored in this workspace. Dates and times use India Standard Time.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {fields.map((f) => (
                <label
                  key={f.key}
                  className={
                    "grid gap-1.5 text-sm font-medium " +
                    (f.type === "textarea" ? "sm:col-span-2" : "")
                  }
                >
                  {f.label}
                  {f.required ? " *" : ""}
                  {f.type === "select" || f.type === "link" ? (
                    <select
                      required={f.required}
                      disabled={busy || !result?.canWrite}
                      className="h-10 rounded-md border bg-background px-2 font-normal text-sm"
                      value={draft[f.key] ?? ""}
                      onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                    >
                      {f.type === "link" && (
                        <option value="">Select {f.label.toLowerCase()}</option>
                      )}
                      {(f.type === "select"
                        ? (f.options ?? []).map((v) => ({ id: v, name: prettyStatus(v) }))
                        : (choices?.[f.source ?? ""] ?? [])
                      ).map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  ) : f.type === "textarea" ? (
                    <textarea
                      maxLength={4000}
                      disabled={busy || !result?.canWrite}
                      required={f.required}
                      className="min-h-24 rounded-md border bg-background p-2 font-normal"
                      value={draft[f.key] ?? ""}
                      onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                    />
                  ) : (
                    <Input
                      maxLength={f.type === "email" ? 254 : 180}
                      required={f.required}
                      disabled={busy || !result?.canWrite}
                      type={
                        f.type === "datetime"
                          ? "datetime-local"
                          : f.type === "money" || f.type === "number"
                            ? "number"
                            : f.type === "date" || f.type === "email"
                              ? f.type
                              : "text"
                      }
                      min={f.type === "money" ? 0 : f.type === "number" ? 1 : undefined}
                      step={f.type === "money" ? 0.01 : f.type === "number" ? 1 : undefined}
                      value={draft[f.key] ?? ""}
                      onChange={(e) => setDraft((p) => ({ ...p, [f.key]: e.target.value }))}
                    />
                  )}
                </label>
              ))}
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                Close
              </Button>
              {result?.canWrite && (
                <Button type="submit" disabled={busy || options.isPending}>
                  {busy ? "Saving…" : "Save record"}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
