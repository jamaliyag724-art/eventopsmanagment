import type { ReactNode } from "react";
import { Check, Circle, CalendarDays, MapPin, Users, ArrowUpRight } from "lucide-react";
import { journey } from "@/lib/client-journey";
import { formatDate, formatMoney } from "@/lib/client-workflow";
import type { RequestRecord } from "./client-workflow-ui";
export function JourneyStatus({
  request,
  staff = false,
}: {
  request: RequestRecord;
  staff?: boolean;
}) {
  const j = journey(request, staff);
  return (
    <span
      className={
        "inline-flex rounded-full px-3 py-1 text-xs font-semibold " +
        (j.closed ? "bg-muted text-foreground" : "bg-primary/10 text-primary")
      }
    >
      {j.label}
    </span>
  );
}
export function JourneyProgress({
  request,
  staff = false,
}: {
  request: RequestRecord;
  staff?: boolean;
}) {
  const j = journey(request, staff);
  const steps = [
    "Brief",
    "Review",
    "Quotation",
    "Accepted",
    "Arrangements",
    "Confirmed",
    "In progress",
    "Completed",
  ];
  return (
    <div className="rounded-xl border bg-card p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{staff ? "Next action" : "What happens next"}</h3>
        <JourneyStatus request={request} staff={staff} />
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{j.next}</p>
      {j.step >= 0 && (
        <ol aria-label="Event journey" className="grid grid-cols-2 gap-y-3 gap-x-3 sm:grid-cols-4 xl:grid-cols-8">
          {steps.map((label, i) => (
            <li
              key={label}
              aria-current={i === j.step ? "step" : undefined}
              className={
                "flex min-w-0 items-center gap-1.5 text-xs sm:flex-col sm:items-start " +
                (i === j.step
                  ? "font-semibold text-primary"
                  : i < j.step
                    ? "text-foreground"
                    : "text-muted-foreground")
              }
            >
              <span
                className={
                  "flex size-7 shrink-0 items-center justify-center rounded-full border " +
                  (i <= j.step ? "border-primary bg-primary/10 text-primary" : "bg-muted")
                }
              >
                {i < j.step ? (
                  <Check size={14} />
                ) : i === j.step ? (
                  <Circle size={12} fill="currentColor" />
                ) : (
                  i + 1
                )}
              </span>
              <span className="min-w-0 break-words">{label}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
export function EventSummaryCard({
  request: r,
  onOpen,
  staff = false,
  customer,
}: {
  request: RequestRecord;
  onOpen: () => void;
  staff?: boolean;
  customer?: string;
}) {
  return (
    <article className="rounded-xl border bg-card p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap justify-between items-start gap-2">
        <h3 className="font-semibold text-lg break-words">{r.title}</h3>
        <JourneyStatus request={r} staff={staff} />
      </div>
      {customer && <p className="text-sm text-muted-foreground break-words">{customer}</p>}
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={15} />
          {formatDate(r.startAt)} IST
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin size={15} />
          {r.city}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users size={15} />
          {r.guestCount.toLocaleString("en-IN")} guests
        </span>
      </div>
      <p className="text-sm">
        {r.eventType} · {formatMoney(r.budgetPaise)} target budget
      </p>
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {staff
          ? "Manage request"
          : r.status === "PROPOSAL_SENT"
            ? "Review quotation"
            : "View event"}{" "}
        <ArrowUpRight size={16} />
        <span className="sr-only">: {r.title}</span>
      </button>
    </article>
  );
}
export type DetailSection =
  "brief" | "quotation" | "arrangements" | "delivery" | "installments" | "messages" | "updates";
export function DetailNav({
  sections,
  active,
  select,
}: {
  sections: { id: DetailSection; label: string }[];
  active: DetailSection;
  select: (id: DetailSection) => void;
}) {
  return (
    <nav
      aria-label="Event sections"
      className="flex flex-wrap gap-1 rounded-xl border bg-card p-1.5"
    >
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          onClick={() => select(s.id)}
          aria-current={active === s.id ? "page" : undefined}
          className={
            "rounded-lg px-3 py-2 text-sm font-medium transition-colors " +
            (active === s.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-primary")
          }
        >
          {s.label}
        </button>
      ))}
    </nav>
  );
}
export function DetailPane({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-xl border bg-card p-4 sm:p-6 shadow-sm space-y-4">
      {children}
    </section>
  );
}
