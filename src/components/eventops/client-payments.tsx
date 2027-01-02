import { useState, useRef, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { QrCode, CheckCircle2, ShieldCheck, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  createPaymentSchedule,
  getAgencyPaymentPlan,
  getCustomerPaymentPlan,
  getDemoCheckout,
  confirmDemoCheckout,
  verifyManualPayment,
} from "@/lib/client-payments.functions";
import { defaultInstallments, type InstallmentInput } from "@/lib/client-payments";
import { formatMoney, formatDate, parseRupees } from "@/lib/client-workflow";
import { fieldClass, ErrorNotice, Field, panelClass } from "./client-workflow-ui";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";

type Ledger = Awaited<ReturnType<typeof getCustomerPaymentPlan>>;
type Item = Ledger["rows"][number];
export type PaymentFlags = { demo: boolean; manual: boolean };
const defaultFlags = { demo: false, manual: false };
const indiaDay = (date: Date | string) =>
  new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(new Date(date));
const dayInput = (date: Date) => date.toISOString().slice(0, 10);
const receiptEscape = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export function receiptHtml(title: string, item: Item, demo: boolean) {
  const time = demo ? item.demoPaidAt : item.verifiedPaidAt;
  if (!time) throw new Error("Receipt not available.");
  const heading = demo
    ? "SIMULATED RECEIPT — NO MONEY TRANSFERRED"
    : "Manual payment acknowledgment";
  const reference = (demo ? "SIM-" : "ACK-") + item.id;
  const note = demo
    ? "SIMULATED TRANSACTION. Not proof of payment, not an invoice, not valid for any financial or booking purpose."
    : "Payment recorded by UTSAV staff following manual verification. This acknowledgment is not a tax invoice or independent bank confirmation.";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title><style>
    body{margin:0;background:#f7f2e8;color:#30271e;font:16px system-ui,sans-serif}main{max-width:650px;margin:40px auto;background:white;border:1px solid #d8ccb8;border-radius:14px;padding:32px}h1{font-size:24px;color:#792e24}h2{font-size:32px}dt{color:#685b4e;font-size:13px}dd{margin:4px 0 18px;overflow-wrap:anywhere}.notice{border:2px solid #792e24;background:#fff7eb;color:#792e24;padding:14px;font-weight:700}button{background:#792e24;color:white;border:0;padding:12px;border-radius:6px;cursor:pointer}@media print{body{background:white}main{margin:0;max-width:none;border:0}button{display:none}}
    </style></head><body><main><p>उत्सव · UTSAV</p><h1>${heading}</h1><p class="notice">${note}</p><h2>${formatMoney(item.amountPaise)}</h2><dl>
    <dt>Event</dt><dd>${receiptEscape(title)}</dd><dt>Installment</dt><dd>${receiptEscape(item.label)}</dd><dt>Reference</dt><dd>${receiptEscape(reference)}</dd><dt>Recorded on (IST)</dt><dd>${receiptEscape(formatDate(time))}</dd><dt>Method</dt><dd>${demo ? "Practice QR checkout" : receiptEscape(item.verifiedMethod || "Manual")}</dd></dl><button onclick="window.print()">Print / Save as PDF</button></main></body></html>`;
}
function downloadReceipt(title: string, item: Item, demo: boolean) {
  const url = URL.createObjectURL(
    new Blob([receiptHtml(title, item, demo)], { type: "text/html;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = (demo ? "UTSAV-SIMULATION-" : "UTSAV-ACK-") + item.id + ".html";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function checkoutPath(requestId: string, installmentId: string) {
  return (
    "/client?" +
    new URLSearchParams({
      checkoutRequest: requestId,
      checkoutInstallment: installmentId,
    }).toString()
  );
}
export function checkoutTarget(search: Record<string, unknown>): InstallmentInput | undefined {
  const valid = (v: unknown): v is string =>
    typeof v === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(v);
  if (valid(search["checkoutRequest"]) && valid(search["checkoutInstallment"]))
    return { requestId: search["checkoutRequest"], installmentId: search["checkoutInstallment"] };
  if (valid(search["demoRequest"]) && valid(search["demoInstallment"]))
    return { requestId: search["demoRequest"], installmentId: search["demoInstallment"] };
  return undefined;
}
function ReceiptButton({ title, item, demo }: { title: string; item: Item; demo: boolean }) {
  return (
    <Button size="sm" variant="outline" onClick={() => downloadReceipt(title, item, demo)}>
      <Download size={15} aria-hidden="true" />{" "}
      {demo ? "Download receipt (simulation)" : "Download acknowledgment"}
    </Button>
  );
}
function QrCheckout({ requestId, item }: { requestId: string; item: Item }) {
  const [qr, setQr] = useState<string>(),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const path = checkoutPath(requestId, item.id);
  async function show() {
    if (qr) {
      setQr(undefined);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const encoder = await import("qrcode");
      setQr(
        await encoder.toDataURL(new URL(path, location.origin).href, {
          errorCorrectionLevel: "M",
          margin: 4,
          width: 260,
          color: { dark: "#231b17", light: "#ffffff" },
        }),
      );
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-2">
      <Button variant="outline" size="sm" onClick={show} disabled={busy}>
        <QrCode size={16} aria-hidden="true" /> {qr ? "Hide checkout QR" : "Show checkout QR"}
      </Button>
      <ErrorNotice error={error} />
      {qr && (
        <div className="rounded-lg border border-border bg-background p-4 text-center space-y-3">
          <p className="text-sm font-bold text-primary">PRACTICE CHECKOUT · NO MONEY TRANSFER</p>
          <img
            src={qr}
            width={260}
            height={260}
            className="mx-auto max-w-full rounded-md bg-white"
            alt="Practice checkout QR code. Scan with your phone camera."
          />
          <p className="text-sm text-muted-foreground">
            Scan with your phone camera, sign in to the same customer account, and confirm the
            simulated payment.
          </p>
          <a
            href={path}
            className="inline-block font-semibold text-primary underline underline-offset-4"
          >
            Open checkout on this device
          </a>
        </div>
      )}
    </div>
  );
}
export function DemoCheckout({ target, userId }: { target: InstallmentInput; userId: string }) {
  const qc = useQueryClient();
  const [acknowledged, setAcknowledged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const guard = useRef(false);
  const key = ["demo-event-checkout", userId, target.requestId, target.installmentId];
  const query = useQuery({
    queryKey: key,
    queryFn: () => getDemoCheckout({ data: target }),
    retry: false,
  });
  async function confirm() {
    if (guard.current || !acknowledged) return;
    guard.current = true;
    setBusy(true);
    setError(null);
    try {
      await confirmDemoCheckout({ data: { ...target, acknowledgeSimulation: true } });
      await Promise.all([
        query.refetch(),
        qc.invalidateQueries({ queryKey: ["customer-event-payments", userId, target.requestId] }),
      ]);
    } catch (e) {
      setError(e);
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  return (
    <section className={panelClass + " mx-auto max-w-xl space-y-5"}>
      <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-950">
        <p className="font-semibold">Practice checkout · No real money collected</p>
        <p className="mt-1 text-sm">
          This is an interactive simulation. Do not enter bank, UPI or card details. A simulated
          receipt is not proof of payment.
        </p>
      </div>
      {query.isPending && <p role="status">Loading your installment…</p>}
      {query.isError && <ErrorNotice error={query.error} />}
      {query.data && (
        <>
          <div>
            <h2 className="text-xl font-semibold">{query.data.title}</h2>
            <p className="text-sm text-muted-foreground">{query.data.item.label}</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {formatMoney(query.data.item.amountPaise)}
            </p>
          </div>
          {query.data.item.demoPaidAt ? (
            <div className="space-y-3" role="status">
              <div className="flex gap-2 items-center text-emerald-800 font-semibold">
                <CheckCircle2 size={22} aria-hidden="true" /> Simulation completed
              </div>
              <p className="text-sm text-muted-foreground">
                No money was transferred. Your actual balance and event status are unchanged.
              </p>
              <ReceiptButton title={query.data.title} item={query.data.item} demo={true} />
            </div>
          ) : query.data.cancelled || query.data.item.verifiedPaidAt ? (
            <p>Simulation unavailable for this installment.</p>
          ) : (
            <>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                />{" "}
                I understand this is a simulation, not a real payment.
              </label>
              <Button className="w-full" disabled={!acknowledged || busy} onClick={confirm}>
                {busy ? "Processing simulation…" : "Complete checkout simulation"}
              </Button>
            </>
          )}
        </>
      )}
      <ErrorNotice error={error} />
      <a
        href="/client"
        className="inline-block text-sm font-semibold text-primary underline underline-offset-4"
      >
        Back to my events
      </a>
    </section>
  );
}
function ScheduleEditor({
  quotePaise,
  onSave,
  busy,
}: {
  quotePaise: number;
  onSave: (data: { label: string; amountPaise: number; dueDate: string }[]) => Promise<void>;
  busy: boolean;
}) {
  const [rows, setRows] = useState(() =>
    defaultInstallments(quotePaise).map((r, i) => ({
      label: r.label,
      amount: (r.amountPaise / 100).toFixed(2),
      date: dayInput(new Date(Date.now() + i * 86400000)),
    })),
  );
  const [error, setError] = useState<unknown>(null);
  function update(i: number, field: "label" | "amount" | "date", value: string) {
    setRows((old) => old.map((r, j) => (i === j ? { ...r, [field]: value } : r)));
  }
  let sum: number | undefined;
  try {
    sum = rows.reduce((s, r) => s + parseRupees(r.amount), 0);
  } catch {
    /* show validation on submit */
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await onSave(
        rows.map((r) => ({ label: r.label, amountPaise: parseRupees(r.amount), dueDate: r.date })),
      );
    } catch (e) {
      setError(e);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Set the installments against the approved quotation. Review dates and amounts before
        publishing; the published schedule is locked.
      </p>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 sm:grid-cols-2 rounded-lg border p-3">
          <Field label="Installment">
            <input
              className={fieldClass}
              required
              minLength={2}
              maxLength={60}
              value={r.label}
              onChange={(e) => update(i, "label", e.target.value)}
            />
          </Field>
          <Field label="Amount (₹)">
            <input
              className={fieldClass}
              required
              inputMode="decimal"
              value={r.amount}
              onChange={(e) => update(i, "amount", e.target.value)}
            />
          </Field>
          <Field label="Due date">
            <input
              className={fieldClass}
              required
              type="date"
              value={r.date}
              onChange={(e) => update(i, "date", e.target.value)}
            />
          </Field>
          {rows.length > 1 && (
            <Button
              className="self-end"
              type="button"
              variant="outline"
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
            >
              Remove
            </Button>
          )}
        </div>
      ))}
      {rows.length < 6 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() =>
            setRows([
              ...rows,
              {
                label: "Installment " + (rows.length + 1),
                amount: "",
                date: rows.at(-1)?.date || dayInput(new Date()),
              },
            ])
          }
        >
          Add installment
        </Button>
      )}
      <p className="text-sm font-semibold">
        Total: {sum === undefined ? "Enter amounts" : formatMoney(sum)} / {formatMoney(quotePaise)}
      </p>
      <ErrorNotice error={error} />
      <Button type="submit" disabled={busy || sum !== quotePaise}>
        Publish installment schedule
      </Button>
    </form>
  );
}
function VerifyForm({
  onSave,
  busy,
}: {
  onSave: (method: "UPI" | "BANK_TRANSFER" | "CASH", reference: string) => Promise<void>;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false),
    [checked, setChecked] = useState(false);
  return open ? (
    <form
      className="space-y-2 rounded-lg border p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        await onSave(
          String(f.get("method")) as "UPI" | "BANK_TRANSFER" | "CASH",
          String(f.get("reference")),
        );
      }}
    >
      <Field label="Verified payment method">
        <select className={fieldClass} name="method">
          <option value="UPI">UPI</option>
          <option value="BANK_TRANSFER">Bank transfer</option>
          <option value="CASH">Cash</option>
        </select>
      </Field>
      <Field label="Unique transaction / cash receipt reference">
        <input name="reference" minLength={3} maxLength={100} required className={fieldClass} />
      </Field>
      <label className="flex gap-2 text-sm items-start">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-1"
        />{" "}
        I independently verified receipt of the full installment amount. Simulations do not count.
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={busy || !checked}>
          Record verified payment
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            setOpen(false);
            setChecked(false);
          }}
        >
          Cancel
        </Button>
      </div>
    </form>
  ) : (
    <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
      <ShieldCheck size={15} aria-hidden="true" /> Record actual payment
    </Button>
  );
}
export function EventPayments({
  requestId,
  userId,
  organizationId,
  agency = false,
  canVerify = false,
  flags = defaultFlags,
}: {
  requestId: string;
  userId: string;
  organizationId?: string;
  agency?: boolean;
  canVerify?: boolean;
  flags?: PaymentFlags;
}) {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const key = agency
    ? [...workspaceQueryKeys.tenant(organizationId || ""), userId, "event-payments", requestId]
    : ["customer-event-payments", userId, requestId];
  const query = useQuery({
    queryKey: key,
    queryFn: () =>
      agency
        ? getAgencyPaymentPlan({ data: { requestId } })
        : getCustomerPaymentPlan({ data: { requestId } }),
    enabled: flags.demo || flags.manual,
    retry: false,
  });
  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  if (!flags.demo && !flags.manual) return null;
  if (query.isPending)
    return (
      <p role="status" className="text-sm">
        Loading installments…
      </p>
    );
  if (query.isError || !query.data) return <ErrorNotice error={query.error} />;
  const p = query.data,
    actual = p.totals.verified;
  return (
    <section className="rounded-xl border border-border bg-background p-4 space-y-4">
      <div className="flex items-center flex-wrap justify-between gap-2">
        <h3 className="font-semibold text-lg">Booking installments</h3>
        <Button variant="outline" size="sm" onClick={() => query.refetch()}>
          Refresh installments
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Approved quotation", p.quotePaise],
          ["Verified received", actual],
          ["Actual balance", p.quotePaise - actual],
        ].map(([label, val]) => (
          <div key={label} className="rounded-lg border bg-card p-3">
            <p className="text-xs font-medium text-muted-foreground">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{formatMoney(Number(val))}</p>
          </div>
        ))}
      </div>
      {p.flags.demo && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
          <strong>Practice checkout · {formatMoney(p.totals.simulated)} simulated</strong>
          <p className="mt-1">
            No real money is collected. Simulation results do not change the actual balance or
            booking status.
          </p>
        </div>
      )}
      <ErrorNotice error={error} />
      {!p.rows.length ? (
        agency && !p.cancelled ? (
          <ScheduleEditor
            quotePaise={p.quotePaise}
            busy={busy}
            onSave={(installments) =>
              act(() => createPaymentSchedule({ data: { requestId, installments } }))
            }
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            An installment schedule has not been published.
          </p>
        )
      ) : (
        <div className="space-y-3">
          {p.rows.map((row) => (
            <div key={row.id} className="rounded-lg border bg-card p-3 space-y-3">
              <div className="flex justify-between items-start gap-2">
                <div>
                  <p className="font-semibold">{row.label}</p>
                  <p className="text-xs text-muted-foreground">Due {indiaDay(row.dueAt)}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{formatMoney(row.amountPaise)}</p>
                  <p className="text-xs text-muted-foreground">
                    {row.verifiedPaidAt ? "Verified paid" : "Not verified"}
                  </p>
                </div>
              </div>
              {row.verifiedPaidAt && <ReceiptButton title={p.title} item={row} demo={false} />}
              {p.flags.demo &&
                (row.demoPaidAt ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-amber-800 font-medium">Simulation completed</span>
                    <ReceiptButton title={p.title} item={row} demo={true} />
                  </div>
                ) : (
                  !agency &&
                  !p.cancelled &&
                  !row.verifiedPaidAt && <QrCheckout requestId={requestId} item={row} />
                ))}
              {agency && canVerify && p.flags.manual && !p.cancelled && !row.verifiedPaidAt && (
                <VerifyForm
                  busy={busy}
                  onSave={(method, reference) =>
                    act(() =>
                      verifyManualPayment({
                        data: {
                          requestId,
                          installmentId: row.id,
                          method,
                          reference,
                          acknowledgeVerified: true,
                        },
                      }),
                    )
                  }
                />
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
