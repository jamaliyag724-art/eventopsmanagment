import { useCycle, events, money } from "./india";
import { useHindi } from "./language";
import { useT } from "./language";
import { useState, useRef } from "react";
import {
  CalendarDays,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardList,
  FileText,
  LayoutGrid,
  Wallet,
  ArrowRight,
  ChevronRight,
  Circle,
  Clock3,
  CirclePlay,
} from "lucide-react";

/** A read-only, illustrative product walkthrough. Never reads live workspace data. */
const views = [
  { name: "Overview", icon: LayoutGrid },
  { name: "Planning", icon: ClipboardList },
  { name: "Finance", icon: Wallet },
  { name: "Documents", icon: FileText },
] as const;

type View = (typeof views)[number]["name"];

const tasks = [
  { name: "Finalize run of show", who: "Production", due: "Done", status: "Complete" },
  { name: "Confirm speaker travel", who: "Logistics", due: "Today", status: "In progress" },
  { name: "Approve stage layout", who: "Venue", due: "Tomorrow", status: "To do" },
];

function Metric({ label, value, detail }: { label: string; value: string; detail: string }) {
  const t = useT();

  return (
    <div className="v2-preview-metric">
      <span>{t(label ?? "")}</span>
      <strong>{value}</strong>
      <small>{t(detail ?? "")}</small>
    </div>
  );
}

function Progress({ label, value }: { label: string; value: number }) {
  const t = useT();

  return (
    <div className="v2-preview-progress">
      <div>
        <span>{t(label ?? "")}</span>
        <strong>{value}%</strong>
      </div>
      <div
        className="v2-progress-track"
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <span style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

function TaskRows({ assignment, upcoming = false }: { assignment: string; upcoming?: boolean }) {
  const t = useT();

  const hi = useHindi();
  if (upcoming && tasks.every((task) => task.status === "Complete"))
    return <p>{hi ? "सभी काम पूरे हो गए हैं।" : "All tasks complete."}</p>;
  return (
    <div className="v2-preview-list">
      {tasks.map((task, i) =>
        upcoming && task.status === "Complete" ? null : (
          <div key={task.name} className="v2-preview-row">
            {task.status === "Complete" ? (
              <CheckCircle2 className="v2-icon-done" aria-hidden="true" />
            ) : (
              <Circle aria-hidden="true" />
            )}
            <div>
              <strong>{i === 1 ? assignment : t(task.name ?? "")}</strong>
              <small>{t(task.who ?? "")}</small>
            </div>
            <span
              className={
                task.status === "Complete" ? "v2-sample-status positive" : "v2-sample-status"
              }
            >
              {t(task.due ?? "")}
            </span>
          </div>
        ),
      )}
    </div>
  );
}

function BudgetRows({ spent }: { spent: number }) {
  const t = useT();

  return (
    <div className="v2-preview-list">
      {[
        ["Venue", money(Math.round(spent * 0.5))],
        ["Production & AV", money(Math.round(spent * 0.35))],
        ["Hospitality", money(Math.round(spent * 0.15))],
      ].map(([label, value]) => (
        <div key={label} className="v2-budget-row">
          <span>{t(label ?? "")}</span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}

export function ProductPreview({ compact = false }: { compact?: boolean }) {
  const t = useT();

  const c = useCycle(events.length, 8500),
    hi = useHindi(),
    e = events[c.index]!,
    spent = (e[5] * e[6]) / 100;
  const short = (n: number) =>
    n >= 100000
      ? "₹" + (n / 100000).toFixed(2) + "L"
      : n % 1000 === 0
        ? "₹" + n / 1000 + "K"
        : money(n);
  const [view, setView] = useState<View>("Overview");
  const [tour, setTour] = useState(false);
  const start = useRef<HTMLButtonElement>(null);
  const guide = useRef<HTMLDivElement>(null);
  const step = views.findIndex((item) => item.name === view);
  const hints: Record<View, string> = {
    Overview:
      "Start with the summit. The team has finished 19 of 25 tasks. Which ones still need attention?",
    Planning:
      "Logistics needs to confirm speaker travel today. Next, check how much budget is left.",
    Finance:
      "The team has spent ₹1,60,000 of ₹2,50,000. That leaves ₹90,000. Now find the venue quote.",
    Documents:
      "Venue quote.pdf sits beside the event brief and budget. You can keep all three with your event.",
  };
  function guideTo(index: number) {
    setView(views[index]?.name ?? "Overview");
    c.choose(0);
    setTour(true);
    requestAnimationFrame(() => {
      guide.current?.focus({ preventScroll: true });
      if (guide.current) {
        const top = guide.current.getBoundingClientRect().top;
        if (top !== 0 && (top < 90 || top > window.innerHeight * 0.45))
          window.scrollBy({ top: top - 100, behavior: "instant" });
      }
    });
  }
  function finish() {
    setTour(false);
    setView("Overview");
    requestAnimationFrame(() => start.current?.focus());
  }
  return (
    <div className={`v2-demo ${compact ? "v2-demo-compact" : ""}`}>
      <div className="v2-demo-toolbar">
        <span className="v2-demo-brand">
          <span className="v2-app-mark">उ.</span> {t("Utsav workspace")}
        </span>
        <span className="v2-sample-label">
          <span /> {t("Sample data")}
        </span>
      </div>
      {!tour && (
        <div className="i-picker">
          <select
            aria-label={hi ? "नमूना आयोजन" : "Sample event"}
            value={c.index}
            onChange={(ev) => c.choose(Number(ev.target.value))}
          >
            {events.map((ev, i) => (
              <option key={ev[1]} value={i}>
                {ev[hi ? 2 : 1]}
              </option>
            ))}
          </select>
        </div>
      )}
      {tour && (
        <div
          className="u3-guide"
          ref={guide}
          tabIndex={-1}
          onKeyDown={(e) => {
            if (e.key === "Escape") finish();
          }}
        >
          <div aria-live="polite">
            <strong>
              {step + 1} / 4 · {t(view ?? "")}
            </strong>
            <p>{t(hints[view] ?? "")}</p>
          </div>
          <div className="u3-controls">
            <button type="button" onClick={finish}>
              {t("Exit tour")}
            </button>
            {step > 0 && (
              <button type="button" onClick={() => guideTo(step - 1)}>
                {t("Back")}
              </button>
            )}
            <button type="button" onClick={() => (step === 3 ? finish() : guideTo(step + 1))}>
              {step === 3 ? t("Finish tour") : t("Next")} <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}
      <div className="v2-demo-inner">
        <div className="v2-demo-nav" role="group" aria-label={t("Product preview views")}>
          {views.map(({ name, icon: Icon }) => (
            <button
              key={name}
              type="button"
              className={view === name ? "is-active" : ""}
              aria-pressed={view === name}
              onClick={() => {
                c.pause(true);
                setView(name);
              }}
            >
              <Icon size={16} aria-hidden="true" />
              <span>{t(name ?? "")}</span>
            </button>
          ))}
        </div>
        <div key={view + c.index} className="v2-demo-panel">
          <div className="v2-demo-breadcrumb">
            <span>{t("Events")}</span>
            <ChevronRight size={12} aria-hidden="true" />
            <span>{t(view ?? "")}</span>
          </div>
          <div className="v2-demo-title">
            <img
              aria-hidden="true"
              alt=""
              width={831}
              height={465}
              fetchPriority="high"
              src={"/" + e[0]}
            />
            <div>
              <h3>{e[hi ? 2 : 1]}</h3>
              <p>
                <CalendarDays size={13} aria-hidden="true" /> {e[hi ? 4 : 3]} · 2027
              </p>
            </div>
            <span className="v2-sample-status positive">{t("In progress")}</span>
          </div>
          {view === "Overview" && (
            <>
              <div className="v2-preview-metrics">
                <Metric
                  label={t("Tasks completed")}
                  value={e[7] * 4 + "%"}
                  detail={e[7] + (hi ? " / 25 कार्य" : " of 25 tasks")}
                />
                <Metric
                  label={t("Budget used")}
                  value={e[6] + "%"}
                  detail={short(spent) + " / " + short(e[5])}
                />
                <Metric
                  label={t("Event partners")}
                  value={String(e[8])}
                  detail={t("Vendors & sponsors")}
                />
              </div>
              <div className="v2-preview-split">
                <div className="v2-preview-block">
                  <div className="v2-preview-sectionhead">
                    <ChartNoAxesCombined size={16} aria-hidden="true" />
                    <strong>{t("Operational readiness")}</strong>
                  </div>
                  <Progress label={t("Production & AV")} value={Math.min(100, e[7] * 4 + 12)} />
                  <Progress label={t("Venue & logistics")} value={e[7] * 4 - 4} />
                  <Progress label={t("Team assignments")} value={Math.min(100, e[7] * 4 + 15)} />
                </div>
                <div className="v2-preview-block">
                  <div className="v2-preview-sectionhead">
                    <ClipboardList size={16} aria-hidden="true" />
                    <strong>{t("Next up")}</strong>
                  </div>
                  <TaskRows upcoming assignment={e[hi ? 10 : 9]} />
                </div>
              </div>
            </>
          )}
          {view === "Planning" && (
            <>
              <div className="v2-preview-metrics">
                <Metric label={t("Complete")} value={String(e[7])} detail={t("Of 25 tasks")} />
                <Metric
                  label={t("In progress")}
                  value={String(Math.min(4, 24 - e[7]))}
                  detail={t("Assigned owners")}
                />
                <Metric
                  label={t("To do")}
                  value={String(Math.max(1, 21 - e[7]))}
                  detail={t("Upcoming")}
                />
              </div>
              <div className="v2-preview-block v2-preview-wide">
                <div className="v2-preview-sectionhead">
                  <Clock3 size={16} aria-hidden="true" />
                  <strong>{t("Run of show & tasks")}</strong>
                </div>
                <TaskRows assignment={e[hi ? 10 : 9]} />
              </div>
            </>
          )}
          {view === "Finance" && (
            <>
              <div className="v2-preview-metrics">
                <Metric label={t("Event budget")} value={short(e[5])} detail={t("Planned")} />
                <Metric label={t("Recorded")} value={short(spent)} detail={t("Expenses")} />
                <Metric
                  label={t("Remaining")}
                  value={short(e[5] - spent)}
                  detail={t("Budget less expenses")}
                />
              </div>
              <div className="v2-preview-block v2-preview-wide">
                <div className="v2-preview-sectionhead">
                  <Wallet size={16} aria-hidden="true" />
                  <strong>{t("Expense overview")}</strong>
                </div>
                <BudgetRows spent={spent} />
                <Progress label={t("Budget used")} value={e[6]} />
              </div>
            </>
          )}
          {view === "Documents" && (
            <>
              <div className="v2-preview-metrics">
                <Metric label={t("Documents")} value="3" detail={t("Sample files")} />
                <Metric label={t("Storage")} value="1.4 MB" detail={t("of 20 MiB allotted")} />
                <Metric label={t("Access")} value="Private" detail={t("Workspace only")} />
              </div>
              <div className="v2-preview-block v2-preview-wide">
                <div className="v2-preview-sectionhead">
                  <FileText size={16} aria-hidden="true" />
                  <strong>{t("Event document library")}</strong>
                </div>
                <div className="v2-preview-list">
                  {[
                    ["Event brief.pdf", "Planning"],
                    ["Venue quote.pdf", "Venue"],
                    ["Budget.xlsx", "Finance"],
                  ].map(([name, category]) => (
                    <div className="v2-preview-row" key={name}>
                      <FileText aria-hidden="true" />
                      <div>
                        <strong>{t(name ?? "")}</strong>
                        <small>{t(category ?? "")}</small>
                      </div>
                      <span className="v2-sample-status">{t("Sample")}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
      {!tour && (
        <div className="v2-demo-caption">
          <button className="u3-tour" type="button" ref={start} onClick={() => guideTo(0)}>
            <CirclePlay size={18} /> {t("Take a guided tour")}
          </button>
          <span>{t("4 steps · No login")}</span>
        </div>
      )}
    </div>
  );
}
