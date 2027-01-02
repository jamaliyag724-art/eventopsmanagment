import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { formatDate, formatMoney, workflowLabel, type QuoteLine } from "@/lib/client-workflow";
import type { CustomerList } from "@/lib/client-workflow.server";

export type RequestRecord = CustomerList["items"][number];
export const fieldClass =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
export const panelClass = "rounded-xl border border-border bg-card p-5 shadow-sm";
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
export function ErrorNotice({ error }: { error: unknown }) {
  return error ? (
    <p
      role="alert"
      className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
    >
      {error instanceof Error ? error.message : "Unable to complete this operation. Please retry."}
    </p>
  ) : null;
}
export function Status({ value }: { value: string }) {
  return (
    <span className="inline-flex rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-foreground">
      {workflowLabel(value)}
    </span>
  );
}
export function Pagination({
  page,
  hasNext,
  setPage,
}: {
  page: number;
  hasNext: boolean;
  setPage: (p: number) => void;
}) {
  return (
    <div className="flex items-center justify-end gap-3 text-sm">
      <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage(page - 1)}>
        Previous
      </Button>
      <span>Page {page + 1}</span>
      <Button variant="outline" size="sm" disabled={!hasNext} onClick={() => setPage(page + 1)}>
        Next
      </Button>
    </div>
  );
}
export function RequestDetails({
  request: r,
  customerView = false,
  hideHeading = false,
}: {
  request: RequestRecord;
  customerView?: boolean;
  hideHeading?: boolean;
}) {
  return (
    <div className="space-y-4">
      {!hideHeading && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-semibold">{r.title}</h3>
          <Status value={customerView && r.event ? r.event.status : r.status} />
        </div>
      )}
      {customerView && r.proposals.some((p) => p.status === "APPROVED") && (
        <div className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/50 p-3">
          <div>
            <p className="text-sm text-muted-foreground">Your budget</p>
            <p className="text-lg font-semibold">{formatMoney(r.budgetPaise)}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Approved quotation</p>
            <p className="text-lg font-semibold">
              {formatMoney(r.proposals.find((p) => p.status === "APPROVED")!.totalPaise)}
            </p>
          </div>
        </div>
      )}
      <dl className="grid grid-cols-2 gap-3 text-sm">
        {[
          ["Event type", r.eventType],
          ["City", r.city],
          ["Starts (IST)", formatDate(r.startAt)],
          ["Ends (IST)", formatDate(r.endAt)],
          ["Guests", r.guestCount.toLocaleString("en-IN")],
          ["Target budget", formatMoney(r.budgetPaise)],
          ["Venue", r.venueName || "To be arranged"],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-medium break-words">{value}</dd>
          </div>
        ))}
      </dl>
      <div>
        <h4 className="mb-2 text-sm font-semibold">Requested services</h4>
        <div className="flex flex-wrap gap-2">
          {r.services.map((s) => (
            <span className="rounded-md bg-muted px-2.5 py-1.5 text-sm" key={s}>
              {s}
            </span>
          ))}
        </div>
      </div>
      {r.notes && (
        <p className="whitespace-pre-wrap break-words text-sm">
          <strong>Requirements: </strong>
          {r.notes}
        </p>
      )}
      {r.decisionNote && (
        <p className="whitespace-pre-wrap rounded-md bg-muted p-3 text-sm">{r.decisionNote}</p>
      )}
      {r.event && (
        <div className="rounded-lg border border-border p-3 text-sm">
          <strong>{customerView ? "Current event arrangements: " : "Linked event: "}</strong>
          {r.event.name} · <Status value={r.event.status} />
          <p className="mt-1 text-muted-foreground">
            {formatDate(r.event.startAt)} IST · {r.event.city || r.city} ·{" "}
            {r.event.venueName || "Venue to be arranged"}
          </p>
        </div>
      )}
    </div>
  );
}
export function QuoteDetails({
  request: r,
  proposal: p,
}: {
  request: RequestRecord;
  proposal: RequestRecord["proposals"][number];
}) {
  const lines = p.lines as QuoteLine[];
  return (
    <div className="space-y-3 rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="font-semibold">Quotation · version {p.version}</h4>
        <Status value={p.status} />
      </div>
      <dl className="divide-y divide-border text-sm">
        {lines.map((line, i) => (
          <div key={i} className="flex justify-between gap-3 py-2">
            <dt className="break-words">{line.label}</dt>
            <dd className="shrink-0 font-medium">{formatMoney(line.amountPaise)}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap justify-between gap-2 border-t border-border pt-3 font-semibold">
        <span>Quotation total</span>
        <span>{formatMoney(p.totalPaise)}</span>
      </div>
      {p.totalPaise > r.budgetPaise && (
        <p className="rounded bg-amber-50 px-3 py-2 text-sm text-amber-900">
          {formatMoney(p.totalPaise - r.budgetPaise)} above the requested budget.
        </p>
      )}
      <p className="text-sm">Valid until {formatDate(p.validUntil)} IST.</p>
      {p.notes && <p className="whitespace-pre-wrap break-words text-sm">{p.notes}</p>}
      {p.responseNote && (
        <p className="whitespace-pre-wrap break-words rounded bg-muted p-2 text-sm">
          <strong>Customer response: </strong>
          {p.responseNote}
        </p>
      )}
    </div>
  );
}
