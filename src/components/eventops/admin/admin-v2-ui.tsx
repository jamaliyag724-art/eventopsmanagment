import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Download, RefreshCw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCsv, PAGE_SIZE } from "@/lib/admin-v2.config";

export const adminPanel = "rounded-xl border border-border bg-card p-5 shadow-sm";
export const number = (value: number) => value.toLocaleString("en-IN");
export const rupees = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
export const localDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
export const localTime = (value: string) =>
  new Date(value).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const statusName = (value: string) =>
  value
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/^./, (x) => x.toUpperCase());

export function useAdminSearch(search: string) {
  const [filter, setFilter] = useState(search.trim());
  useEffect(() => {
    const timer = setTimeout(() => setFilter(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  return filter;
}
export function QueryState({
  pending,
  error,
  retry,
  children,
}: {
  pending: boolean;
  error: boolean;
  retry: () => void;
  children: ReactNode;
}) {
  if (pending)
    return (
      <div role="status" className={adminPanel + " animate-pulse text-sm text-muted-foreground"}>
        Loading platform data…
      </div>
    );
  if (error)
    return (
      <div role="alert" className={adminPanel}>
        <p className="text-sm">
          Unable to load platform data. Confirm your administrator access and retry.
        </p>
        <Button size="sm" variant="outline" className="mt-3" onClick={retry}>
          Retry
        </Button>
      </div>
    );
  return <>{children}</>;
}
export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Metric({
  title,
  value,
  detail,
  icon: Icon,
}: {
  title: string;
  value: ReactNode;
  detail: ReactNode;
  icon: LucideIcon;
}) {
  return (
    <div className={adminPanel + " min-w-0 flex flex-col justify-between gap-4"}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-muted-foreground">{title}</span>
        <span className="shrink-0 rounded-lg bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div>
        <div className="break-words text-2xl font-semibold tracking-tight tabular-nums sm:text-[27px]">
          {value}
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}
export function Refresh({ fetching, onClick }: { fetching: boolean; onClick: () => void }) {
  return (
    <Button type="button" variant="outline" size="sm" disabled={fetching} onClick={onClick}>
      <RefreshCw className={"mr-2 h-4 w-4 " + (fetching ? "animate-spin" : "")} />
      Refresh
    </Button>
  );
}
export function Export({
  filename,
  rows,
  disabled = false,
}: {
  filename: string;
  rows: unknown[][];
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={disabled || rows.length <= 1}
      onClick={() => {
        const url = URL.createObjectURL(
          new Blob([formatCsv(rows)], { type: "text/csv;charset=utf-8" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}
    >
      <Download className="mr-2 h-4 w-4" />
      Export CSV
    </Button>
  );
}
export function Pagination({
  page,
  total,
  busy,
  setPage,
}: {
  page: number;
  total: number;
  busy: boolean;
  setPage: (page: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
      <span>
        {total
          ? number(Math.min(page * PAGE_SIZE + 1, total)) +
            "–" +
            number(Math.min((page + 1) * PAGE_SIZE, total))
          : "0"}{" "}
        of {number(total)} records
      </span>
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          disabled={page === 0 || busy}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft className="mr-1 h-4 w-4" />
          Previous
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={busy || page >= 10000 || (page + 1) * PAGE_SIZE >= total}
          onClick={() => setPage(page + 1)}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
export function Table({
  columns,
  rows,
  empty = "No matching records.",
}: {
  columns: string[];
  rows: ReactNode[][];
  empty?: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[580px] text-left text-sm">
        <thead className="bg-secondary/60">
          {
            <tr>
              {columns.map((col) => (
                <th
                  key={col}
                  scope="col"
                  className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-muted-foreground"
                >
                  {col}
                </th>
              ))}
            </tr>
          }
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t hover:bg-secondary/20">
              {row.map((cell, j) => (
                <td key={j} className="max-w-[260px] break-words px-4 py-3 align-middle">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td className="p-10 text-center text-muted-foreground" colSpan={columns.length}>
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
export function Status({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      className={
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium " +
        (active ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800")
      }
    >
      {children}
    </span>
  );
}
export const selectClass = "h-9 max-w-full rounded-md border bg-card px-3 text-sm";
