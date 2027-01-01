import { useRef, useState } from "react";
import { Maximize2, X } from "lucide-react";
import { useHindi, useT } from "./language";
import { events } from "./india";

// Public samples only. No session, workspace queries or private contact records.
export const views = [
  ["events", "Events", "See upcoming dates, cities and budgets together."],
  ["planning", "Planning", "Find blocked tasks before the event starts."],
  ["finance", "Finance", "Check each expense against its event and vendor."],
  ["vendors", "Vendors", "Keep your suppliers and their services in one directory."],
] as const;
export type SampleKey = (typeof views)[number][0];
const vendors = [
  ["Kite Audio", "Neel Patel", "neel", "824", "Contracted", "अनुबंधित", "Sound", "ध्वनि"],
  ["Lotus Films", "Tara Rao", "tara", "825", "Preferred", "पसंदीदा", "Photography", "फ़ोटोग्राफ़ी"],
  ["Saffron Stage", "Riya Shah", "riya", "826", "Approved", "स्वीकृत", "Decor", "सजावट"],
  ["Kesar Kitchen", "Aarav Joshi", "aarav", "827", "Contracted", "अनुबंधित", "Catering", "खानपान"],
] as const;
const expenses = [
  ["14 Sep", "14 सित॰", "Sound system", "साउंड सिस्टम", 0, 1, 55000],
  ["10 Sep", "10 सित॰", "Photo booth", "फ़ोटो बूथ", 1, 2, 30000],
  ["06 Sep", "06 सित॰", "Stage flowers", "मंच के फूल", 2, 0, 42000],
  ["02 Sep", "02 सित॰", "Welcome dinner", "स्वागत भोज", 3, 1, 125000],
] as const;
const tasks = [
  ["To do", "करना है", "Confirm volunteer shifts", "स्वयंसेवकों की शिफ़्ट तय करें", "Dev", 22],
  ["In progress", "जारी है", "Book garba ensemble", "गरबा मंडली बुक करें", "Diya", 20],
  ["Blocked", "रुका हुआ", "Confirm stage layout", "मंच का नक्शा तय करें", "Ananya", 18],
  ["Done", "पूरा हुआ", "Book sound system", "साउंड सिस्टम बुक करें", "Ravi", 14],
] as const;
const inr = (amount: number) => "₹" + amount.toLocaleString("en-IN");
function Sample({ view }: { view: SampleKey }) {
  const hi = useHindi();
  const l = (en: string, h: string) => (hi ? h : en);
  if (view === "events")
    return (
      <div className="u51-events">
        {(
          [
            [1, "10 Oct", "10 अक्तू॰"],
            [2, "20 Nov", "20 नव॰"],
            [0, "18 Dec", "18 दिस॰"],
          ] as const
        ).map(([index, en, h]) => {
          const e = events[index];
          return (
            <article key={index}>
              <img src={"/" + e[0]} width={480} height={230} alt="" loading="lazy" />
              <div>
                <h3>{e[hi ? 2 : 1]}</h3>
                <p>
                  {l(en, h)} 2027 · {e[hi ? 4 : 3]}
                </p>
                <strong>{inr(e[5])}</strong> {l("budget", "बजट")}
              </div>
            </article>
          );
        })}
      </div>
    );
  if (view === "planning")
    return (
      <>
        <div className="u51-summary">
          <strong>{events[1][hi ? 2 : 1]}</strong>
          <span>{l("3 open · 1 blocked · 1 done", "3 खुले · 1 रुका हुआ · 1 पूरा")}</span>
        </div>
        <div className="u51-board">
          {tasks.map(([en, h, name, title, owner, day]) => (
            <article key={en} data-stage={en}>
              <div>
                <strong>{l(en, h)}</strong>
                <span>1</span>
              </div>
              <p>{l(name, title)}</p>
              <small>
                {owner} · {day} {l("Sep", "सित॰")}
              </small>
              {en === "Blocked" && (
                <p className="u51-reason">
                  {l(
                    "Waiting for venue approval. Follow up with the venue manager.",
                    "स्थल की मंज़ूरी बाकी है। स्थल प्रबंधक से संपर्क करें।",
                  )}
                </p>
              )}
            </article>
          ))}
        </div>
      </>
    );
  const finance = view === "finance";
  const headers = finance
    ? [
        l("Date", "तारीख"),
        l("Expense", "खर्च"),
        l("Event", "आयोजन"),
        l("Vendor", "वेंडर"),
        l("Amount", "राशि"),
      ]
    : [
        l("Vendor", "वेंडर"),
        l("Contact", "संपर्क"),
        l("Email", "ईमेल"),
        l("Phone", "फ़ोन"),
        l("Status", "स्थिति"),
      ];
  const rows = finance
    ? expenses.map(([d, dh, n, nh, v, e, amount]) => [
        l(d, dh) + " 2027",
        l(n, nh),
        events[e][hi ? 2 : 1],
        vendors[v][0],
        inr(amount),
      ])
    : vendors.map(([name, contact, alias, suffix, state, stateHi, service, serviceHi]) => [
        <strong key={name}>
          {name}
          <small>{l(service, serviceHi)}</small>
        </strong>,
        contact,
        alias + "@example.com",
        "+91 ••••• ••" + suffix,
        <span className="u51-state" key={state}>
          {l(state, stateHi)}
        </span>,
      ]);
  return (
    <>
      <div className="u51-summary">
        <strong>
          {finance ? l("September 2027", "सितंबर 2027") : l("Vendor directory", "वेंडर सूची")}
        </strong>
        <span>
          {finance
            ? l("Recorded expenses", "दर्ज खर्च") +
              " · " +
              inr(expenses.reduce((total, e) => total + e[6], 0))
            : l("Sample contacts · Numbers masked", "नमूना संपर्क · छिपे नंबर")}
        </span>
      </div>
      <table
        className="u51-records"
        aria-label={finance ? l("Expenses", "खर्च") : l("Vendors", "वेंडर")}
      >
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j} data-label={headers[j]}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
export function ModuleTour({ view, choose }: { view: SampleKey; choose: (v: SampleKey) => void }) {
  const t = useT(),
    hi = useHindi();
  const [, label, benefit] = views.find(([id]) => id === view)!;
  const [expanded, setExpanded] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  return (
    <section className="v2-container v5-tour" id="workspace-screens">
      <div role="group" aria-label={t("Workspace screens")}>
        {views.map(([id, name]) => (
          <button
            key={id}
            id={"preview-" + id}
            type="button"
            onClick={() => choose(id)}
            aria-pressed={id === view}
          >
            {t(name)}
          </button>
        ))}
      </div>
      <figure>
        <figcaption>
          <strong aria-live="polite">{t(benefit)}</strong>
          <button
            type="button"
            className="u51-expand"
            aria-haspopup="dialog"
            onClick={() => {
              setExpanded(true);
              modal.current?.showModal();
            }}
          >
            <Maximize2 size={16} aria-hidden="true" />
            {t("Open full screen")}
          </button>
        </figcaption>
        <div className="u51-screen" key={view}>
          <Sample view={view} />
        </div>
        <p className="u51-legend">
          {t("Sample data")} · {hi ? "केवल देखने के लिए" : "Read-only preview"}
        </p>
      </figure>
      <dialog
        ref={modal}
        onClose={() => setExpanded(false)}
        className="u51-dialog"
        aria-label={t(label)}
      >
        <div>
          <strong>
            {t(label)} · {t("Sample data")}
          </strong>
          <button type="button" onClick={() => modal.current?.close()}>
            <X size={16} aria-hidden="true" />
            {hi ? "बंद करें" : "Close"}
          </button>
        </div>
        {expanded && (
          <>
            <p>
              {t(benefit)} {hi ? "स्क्रीन को बड़ा करने के लिए चित्र खोलें।" : "Open the image to zoom in."}
            </p>
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="u51-shot"
              href={"/v5-" + view + ".webp"}
            >
              <img
                onLoad={(event) => {
                  const frame = event.currentTarget.parentElement;
                  if (frame)
                    frame.scrollLeft =
                      view === "planning"
                        ? event.currentTarget.clientWidth * 0.625 - frame.clientWidth / 2
                        : 0;
                }}
                src={"/v5-" + view + ".webp"}
                alt={t(label) + " — " + t(benefit)}
              />
            </a>
          </>
        )}
      </dialog>
    </section>
  );
}
