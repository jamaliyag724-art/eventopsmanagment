import { EventPayments } from "../client-payments";
import { ClientPublications } from "../client-publications";
import { ClientInbox, ClientConversation, communicationKey } from "../client-communication";
import { AgencyDelivery } from "../client-service-plan";
import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  clientWorkflowOptions,
  listClientRequests,
  changeClientIntake,
  reviewClientRequest,
  sendClientProposal,
  convertClientRequest,
} from "@/lib/client-workflow.functions";
import {
  canQuote,
  canDecline,
  formatMoney,
  parseRupees,
  indiaDate,
  sumQuote,
} from "@/lib/client-workflow";
import {
  ErrorNotice,
  Field,
  Pagination,
  QuoteDetails,
  RequestDetails,
  Status,
  fieldClass,
  panelClass,
  type RequestRecord,
} from "../client-workflow-ui";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";

export function ClientRequestsWorkspace({
  organizationId,
  userId,
  role,
  search,
}: {
  organizationId: string;
  userId: string;
  role: string | null;
  search: string;
}) {
  const roles = (role || "").split(",").map((r) => r.trim());
  const canManage = roles.some((r) => ["owner", "admin", "manager"].includes(r));
  const canToggle = roles.some((r) => ["owner", "admin"].includes(r));
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const qc = useQueryClient();
  const scope = { side: "AGENCY" as const, userId, organizationId };
  const feature = useQuery({
    queryKey: ["client-workflow-enabled"],
    queryFn: () => clientWorkflowOptions(),
    retry: false,
  });
  const key = [...workspaceQueryKeys.tenant(organizationId), userId, "client-requests", page];
  const query = useQuery({
    queryKey: key,
    queryFn: () => listClientRequests({ data: { page } }),
    enabled: !!feature.data?.enabled && canManage,
    retry: false,
  });
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: workspaceQueryKeys.tenant(organizationId) });
    if (feature.data?.communication)
      await qc.invalidateQueries({ queryKey: communicationKey(scope) });
  };
  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  if (!canManage)
    return (
      <div className={panelClass}>
        <h1 className="text-xl font-semibold">Client requests</h1>
        <p className="mt-2 text-sm">
          Only workspace owners, administrators and managers can manage client requests.
        </p>
      </div>
    );
  if (feature.isPending) return <p role="status">Checking client requests access…</p>;
  if (feature.isError) return <ErrorNotice error={feature.error} />;
  if (!feature.data.enabled)
    return (
      <div className={panelClass}>
        <h1 className="text-xl font-semibold">Client requests</h1>
        <p className="mt-2 text-sm">
          Client intake is not enabled on this deployment. Your existing workspace is unchanged.
        </p>
      </div>
    );
  if (query.isPending) return <p role="status">Loading client requests…</p>;
  if (query.isError)
    return (
      <div className="space-y-3">
        <ErrorNotice error={query.error} />
        <Button variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  const data = query.data;
  const requests = data.items.filter((r) =>
    [r.title, r.customer.name, r.customer.email, r.city, r.eventType].some((v) =>
      v.toLowerCase().includes(search.toLowerCase()),
    ),
  );
  const active = requests.find((r) => r.id === selected) || requests[0];
  const link = "/client?agency=" + encodeURIComponent(data.slug);
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-semibold">Client requests</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Review requirements, send a quotation, and turn approved work into an event.
        </p>
      </header>
      {feature.data.communication && (
        <ClientInbox key={organizationId + ":" + userId} scope={scope} />
      )}
      <section className={panelClass + " space-y-3"}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Customer intake · {data.name}</h2>
            <p className="text-sm text-muted-foreground">
              {data.intakeEnabled ? "Accepting new event requests" : "New requests are closed"}.
              Existing requests remain available.
            </p>
          </div>
          {canToggle && (
            <Button
              disabled={busy}
              variant={data.intakeEnabled ? "outline" : "default"}
              onClick={() =>
                act(() => changeClientIntake({ data: { enabled: !data.intakeEnabled } }))
              }
            >
              {data.intakeEnabled ? "Close intake" : "Open intake"}
            </Button>
          )}
        </div>
        {data.intakeEnabled && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline underline-offset-4"
              href={link}
            >
              Open customer portal ↗
            </a>
            <Button
              variant="outline"
              size="sm"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.origin + link);
                  setCopied(true);
                } catch {
                  setError(new Error("Could not copy. Open the link and copy its address."));
                }
              }}
            >
              {copied ? "Copied" : "Copy request link"}
            </Button>
          </div>
        )}
      </section>
      <ErrorNotice error={error} />
      <div className="grid gap-5 lg:grid-cols-[minmax(240px,0.8fr)_minmax(0,1.7fr)]">
        <section className={panelClass + " space-y-3 self-start"}>
          <h2 className="font-semibold">Requests</h2>
          {requests.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No matching requests on this page.{" "}
              {data.intakeEnabled ? "Share the customer link to receive requests." : ""}
            </p>
          )}
          {requests.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === active?.id}
              onClick={() => {
                setSelected(r.id);
                setError(null);
              }}
              className={
                "block w-full rounded-lg border p-3 text-left transition-colors " +
                (r.id === active?.id
                  ? "border-primary bg-muted"
                  : "border-border hover:bg-muted/50")
              }
            >
              <span className="block font-medium break-words">{r.title}</span>
              <span className="block text-sm text-muted-foreground">
                {r.customer.name} · {formatMoney(r.budgetPaise)}
              </span>
              <span className="mt-2 block">
                <Status value={r.status} />
              </span>
            </button>
          ))}
          <Pagination
            page={page}
            hasNext={data.hasNext}
            setPage={(p) => {
              setPage(p);
              setSelected("");
            }}
          />
        </section>
        {active && (
          <section className={panelClass + " space-y-5"}>
            <RequestDetails request={active} />
            <div className="rounded-lg bg-muted/60 p-3 text-sm break-words">
              <strong>Customer: </strong>
              {active.customer.name} · {active.customer.email}{" "}
              {!active.customer.emailVerified && "(email not verified)"}
              {active.phone && <p>Phone: {active.phone}</p>}
            </div>
            <AgencyActions
              key={active.id + active.status + (active.proposals[0]?.id ?? "")}
              request={active}
              busy={busy}
              act={act}
            />
            {feature.data.managedMode && active.status === "CONVERTED" && active.event && (feature.data.payments?.demo || feature.data.payments?.manual) && <EventPayments key={"payment-"+active.id} requestId={active.id} userId={userId} organizationId={organizationId} agency={true} canVerify={canToggle} flags={feature.data.payments} />}
            {feature.data.serviceTracking && active.status === "CONVERTED" && active.event && (
              <AgencyDelivery
                key={active.id}
                requestId={active.id}
                organizationId={organizationId}
                userId={userId}
              />
            )}
            {feature.data.communication && (
              <ClientConversation key={"conversation-" + active.id} scope={scope} requestId={active.id} />
            )}
            {feature.data.managedMode && active.status === "CONVERTED" && active.event && <ClientPublications key={"publications-"+active.id} agency requestId={active.id} organizationId={organizationId} userId={userId}/>}
            {active.proposals.map((p) => (
              <QuoteDetails key={p.id} request={active} proposal={p} />
            ))}
          </section>
        )}
      </div>
    </div>
  );
}
function AgencyActions({
  request: r,
  busy,
  act,
}: {
  request: RequestRecord;
  busy: boolean;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [lines, setLines] = useState([{ label: "", amount: "" }]);
  const [decline, setDecline] = useState(false);
  const [note, setNote] = useState("");
  const [localError, setLocalError] = useState<unknown>(null);
  const [editing, setEditing] = useState(false);
  let total = 0;
  try {
    total = sumQuote(lines.map((l) => ({ label: l.label, amountPaise: parseRupees(l.amount) })));
  } catch {}
  async function submit(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setLocalError(null);
    const form = new FormData(ev.currentTarget);
    try {
      const data = {
        requestId: r.id,
        lines: lines.map((l) => ({ label: l.label, amountPaise: parseRupees(l.amount) })),
        notes: String(form.get("notes") || ""),
        validUntil: indiaDate(String(form.get("expires") || "")),
      };
      await act(() => sendClientProposal({ data }));
    } catch (e) {
      setLocalError(e);
    }
  }
  return (
    <div className="space-y-3 border-t border-border pt-4">
      <div className="flex flex-wrap gap-2">
        {r.status === "SUBMITTED" && (
          <Button
            disabled={busy}
            onClick={() =>
              act(() =>
                reviewClientRequest({ data: { requestId: r.id, action: "review", note: "" } }),
              )
            }
          >
            Start review
          </Button>
        )}
        {canQuote(r.status) && (
          <Button
            disabled={busy}
            variant={editing ? "outline" : "default"}
            onClick={() => setEditing((v) => !v)}
          >
            {editing
              ? "Close proposal editor"
              : r.proposals.length
                ? "Send revised proposal"
                : "Prepare proposal"}
          </Button>
        )}
        {canDecline(r.status) && (
          <Button disabled={busy} variant="outline" onClick={() => setDecline((v) => !v)}>
            Decline request
          </Button>
        )}
        {r.status === "APPROVED" && (
          <Button
            disabled={busy}
            onClick={() => act(() => convertClientRequest({ data: { requestId: r.id } }))}
          >
            Create event from approved proposal
          </Button>
        )}
        {r.status === "CONVERTED" && (
          <Button asChild variant="outline">
            <Link to="/app/$module" params={{ module: "events" }}>
              Open events workspace
            </Link>
          </Button>
        )}
      </div>
      {decline && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act(() =>
              reviewClientRequest({ data: { requestId: r.id, action: "decline", note } }),
            );
          }}
        >
          <Field label="Reason shared with the customer">
            <textarea
              className={fieldClass}
              minLength={3}
              maxLength={1000}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button disabled={busy} type="submit" variant="destructive">
            Confirm decline
          </Button>
        </form>
      )}
      {editing && (
        <form className="space-y-3 rounded-lg border border-border p-4" onSubmit={submit}>
          <h4 className="font-semibold">Proposal line items</h4>
          <p className="text-sm text-muted-foreground">
            Include all applicable costs, fees and taxes in the total. Explain scope and exclusions
            below. Sending a new proposal supersedes any pending version.
          </p>
          {lines.map((line, i) => (
            <div
              key={i}
              className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_120px_auto] sm:items-end"
            >
              <Field label={`Service ${i + 1}`}>
                <input
                  className={fieldClass}
                  required
                  minLength={2}
                  maxLength={160}
                  placeholder="e.g. Catering"
                  value={line.label}
                  onChange={(e) =>
                    setLines((a) =>
                      a.map((l, j) => (i === j ? { ...l, label: e.target.value } : l)),
                    )
                  }
                />
              </Field>
              <Field label="Amount (₹)">
                <input
                  className={fieldClass}
                  inputMode="decimal"
                  required
                  value={line.amount}
                  onChange={(e) =>
                    setLines((a) =>
                      a.map((l, j) => (i === j ? { ...l, amount: e.target.value } : l)),
                    )
                  }
                />
              </Field>
              <Button
                type="button"
                size="sm"
                variant="outline"
                aria-label={`Remove line ${i + 1}`}
                disabled={lines.length === 1}
                onClick={() => setLines((a) => a.filter((_, j) => i !== j))}
              >
                Remove
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={lines.length >= 30}
            onClick={() => setLines((a) => [...a, { label: "", amount: "" }])}
          >
            Add service
          </Button>
          <Field label="Scope, inclusions, exclusions and terms">
            <textarea
              name="notes"
              className={fieldClass}
              required
              minLength={3}
              maxLength={3000}
              rows={3}
            />
          </Field>
          <Field label="Valid until (India time)">
            <input name="expires" type="datetime-local" className={fieldClass} required />
          </Field>
          <p className="text-sm font-semibold">
            Total: {formatMoney(total)} · Budget: {formatMoney(r.budgetPaise)}
          </p>
          <ErrorNotice error={localError} />
          <Button type="submit" disabled={busy}>
            Send proposal to customer
          </Button>
        </form>
      )}
    </div>
  );
}
