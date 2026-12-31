import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { adminRecordSections, type AdminRecordKey } from "@/lib/admin-records.config";
import { listPlatformRecords } from "@/lib/admin-records.functions";

export function AdminRecords({
  search,
  userId,
  initialResource = "events",
}: {
  search: string;
  userId: string;
  initialResource?: AdminRecordKey;
}) {
  const [resource, setResource] = useState<AdminRecordKey>(initialResource);
  const [page, setPage] = useState(0);
  const [filter, setFilter] = useState(search.trim());
  const [selected, setSelected] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter(search.trim());
      setPage(0);
      setSelected(null);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const query = useQuery({
    queryKey: ["platform", userId, "records", resource, page, filter],
    queryFn: () => listPlatformRecords({ data: { resource, page, search: filter } }),
    staleTime: 15_000,
    retry: false,
  });
  const data = query.data;
  const section = adminRecordSections.find((item) => item.key === resource);
  const columns = data?.columns.slice(0, 5) ?? [];
  const start = data && data.total > 0 ? page * data.pageSize + 1 : 0;
  const end = data ? page * data.pageSize + data.rows.length : 0;
  return (
    <section className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Platform records</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Read-only operational records across all workspaces. Credentials and document contents
            are excluded.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={resource}
            onValueChange={(value) => {
              setResource(value as AdminRecordKey);
              setPage(0);
              setSelected(null);
            }}
          >
            <SelectTrigger aria-label="Record category" className="w-[220px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {adminRecordSections.map((item) => (
                <SelectItem key={item.key} value={item.key}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="icon"
            aria-label="Refresh records"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            <RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>
      {query.isPending ? (
        <div
          role="status"
          className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground"
        >
          Loading records…
        </div>
      ) : query.isError ? (
        <div role="alert" className="rounded-lg border border-destructive/30 p-5 text-sm">
          <p>Unable to load records. Confirm your administrator access and retry.</p>
          <Button className="mt-3" variant="outline" size="sm" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        data && (
          <div className="space-y-3">
            <div className="flex flex-wrap justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {section?.label} · {data.total.toLocaleString("en-IN")} matching records
              </span>
              <span>{query.isFetching ? "Updating…" : `${start}–${end} of ${data.total}`}</span>
            </div>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[670px] text-left text-sm">
                <thead className="bg-secondary/65">
                  <tr>
                    {columns.map((column) => (
                      <th
                        key={column.key}
                        scope="col"
                        className="whitespace-nowrap px-3 py-3 text-xs font-semibold"
                      >
                        {column.label}
                      </th>
                    ))}
                    <th scope="col" className="px-3 py-3 text-xs">
                      Details
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr
                      key={row["id"] ?? `${page}-${index}`}
                      className="border-t hover:bg-secondary/25"
                    >
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className="max-w-[260px] break-words px-3 py-3 align-top"
                        >
                          {(row[column.key] ?? "").length > 100
                            ? (row[column.key] ?? "").slice(0, 100) + "…"
                            : (row[column.key] ?? "—")}
                        </td>
                      ))}
                      <td className="px-3 py-2 align-top">
                        <Button variant="outline" size="sm" onClick={() => setSelected(row)}>
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {!data.rows.length && (
                    <tr>
                      <td
                        colSpan={columns.length + 1}
                        className="p-12 text-center text-muted-foreground"
                      >
                        No records found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0 || query.isFetching}
                onClick={() => {
                  setPage((p) => p - 1);
                  setSelected(null);
                }}
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                Previous
              </Button>
              <span className="px-2 text-xs text-muted-foreground">Page {page + 1}</span>
              <Button
                variant="outline"
                size="sm"
                disabled={
                  page >= 10000 || (page + 1) * data.pageSize >= data.total || query.isFetching
                }
                onClick={() => {
                  setPage((p) => p + 1);
                  setSelected(null);
                }}
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )
      )}
      <Dialog
        open={selected !== null && !query.isError}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{section?.label} record</DialogTitle>
            <DialogDescription>Read-only record details.</DialogDescription>
          </DialogHeader>
          <dl className="divide-y rounded-lg border">
            {data?.columns.map((column) => (
              <div key={column.key} className="grid gap-1 p-3 sm:grid-cols-[160px_1fr]">
                <dt className="text-sm font-medium text-muted-foreground">{column.label}</dt>
                <dd className="whitespace-pre-wrap break-words text-sm">
                  {selected?.[column.key]}
                </dd>
              </div>
            ))}
          </dl>
        </DialogContent>
      </Dialog>
    </section>
  );
}
