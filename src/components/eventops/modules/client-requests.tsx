import { AgencyLifecycle } from "../client-lifecycle";
import { EventPayments } from "../client-payments";
import { ClientPublications } from "../client-publications";
import { ClientInbox, ClientConversation, communicationKey } from "../client-communication";
import { AgencyDelivery } from "../client-service-plan";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Settings2, RefreshCw, Search } from "lucide-react";
import { requestStages, requestStageLabel, type RequestStage } from "@/lib/client-journey";
import {
  DetailNav,
  DetailPane,
  EventSummaryCard,
  JourneyProgress,
  JourneyStatus,
  type DetailSection,
} from "../client-journey";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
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
  const [section, setSection] = useState<DetailSection>("brief");
  const [stage, setStage] = useState<RequestStage>("ALL");
  const [localSearch, setLocalSearch] = useState("");
  const [intakeOpen, setIntakeOpen] = useState(false);
  const term = localSearch.trim().slice(0, 150);
  useEffect(() => {
    setPage(0);
    setSelected("");
  }, [term, stage]);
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
  const key = [
    ...workspaceQueryKeys.tenant(organizationId),
    userId,
    "client-requests",
    page,
    term,
    stage,
  ];
  const query = useQuery({
    queryKey: key,
    queryFn: () => listClientRequests({ data: { page, search: term, stage } }),
    enabled: !!feature.data?.enabled && canManage,
    placeholderData: keepPreviousData,
    retry: false,
  });
  const detail = useQuery({
    queryKey: [
      ...workspaceQueryKeys.tenant(organizationId),
      userId,
      "client-request-detail",
      selected,
    ],
    queryFn: () => listClientRequests({ data: { page: 0, requestId: selected } }),
    enabled: !!selected && !!feature.data?.enabled && canManage,
    retry: false,
  });
  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: workspaceQueryKeys.tenant(organizationId) });
    if (feature.data?.communication)
      await qc.invalidateQueries({ queryKey: communicationKey(scope) });
  };
  async function act(fn: () => Promise<unknown>) {
    if (busy) return;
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
  const requests = data.items;
  const active = detail.data?.items.find((r) => r.id === selected);
  const link = feature.data.managedMode
    ? "/client"
    : "/client?agency=" + encodeURIComponent(data.slug);
  function open(r: RequestRecord) {
    setSelected(r.id);
    setSection(
      r.status === "PROPOSAL_SENT" || r.status === "REVISION_REQUESTED" || r.status === "IN_REVIEW"
        ? "quotation"
        : r.status === "CONVERTED" && feature.data?.lifecycle
          ? "delivery"
          : "brief",
    );
    setError(null);
  }
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Client requests</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage the customer journey from brief to quotation, arrangements and completion.
          </p>
        </div>
        {canToggle && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIntakeOpen((v) => !v)}
            aria-expanded={intakeOpen}
          >
            <Settings2 size={16} /> Request settings
          </Button>
        )}
      </header>
      {intakeOpen && canToggle && (
        <DetailPane>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold">New event requests</h2>
              <p className="text-sm text-muted-foreground">
                {data.intakeEnabled ? "Accepting new requests" : "New requests are paused"}.
                Existing requests are unaffected.
              </p>
            </div>
            <Button
              disabled={busy}
              variant={data.intakeEnabled ? "outline" : "default"}
              onClick={() =>
                act(() => changeClientIntake({ data: { enabled: !data.intakeEnabled } }))
              }
            >
              {data.intakeEnabled ? "Pause new requests" : "Accept new requests"}
            </Button>
          </div>
          {data.intakeEnabled && (
            <div className="flex flex-wrap items-center gap-3">
              <a
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm underline"
                href={link}
              >
                Open customer portal ↗
              </a>
              <Button
                size="sm"
                variant="outline"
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
        </DetailPane>
      )}
      <ErrorNotice error={error} />
      {active ? (
        <AgencyEventDetail
          refresh={refresh}
          key={active.id}
          request={active}
          customer={active.customer}
          organizationId={organizationId}
          userId={userId}
          feature={feature.data}
          section={section}
          select={setSection}
          canVerify={canToggle}
          busy={busy}
          act={act}
          back={() => {
            setSelected("");
            setError(null);
          }}
        />
      ) : selected ? (
        <DetailPane>
          <Button variant="ghost" onClick={() => setSelected("")}>
            <ArrowLeft size={16} /> Back to request queue
          </Button>
          {detail.isPending ? (
            <p role="status">Loading request…</p>
          ) : (
            <ErrorNotice error={detail.error ?? new Error("Request not available.")} />
          )}
        </DetailPane>
      ) : (
        <>
          <section className={panelClass + " space-y-4"}>
            <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                <h2 className="text-lg font-semibold">Request queue</h2>
                <p className="text-sm text-muted-foreground">
                  {data.count} matching {data.count === 1 ? "request" : "requests"} ·{" "}
                  {data.intakeEnabled ? "Accepting requests" : "Requests paused"}
                </p>
              </div>
              <Button variant="outline" size="sm" onClick={refresh}>
                <RefreshCw size={15} /> Refresh
              </Button>
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <label className="relative flex-1">
                <span className="sr-only">Search client requests</span>
                <Search size={16} className="absolute left-3 top-3 text-muted-foreground" />
                <input
                  className={fieldClass + " pl-9"}
                  placeholder="Search client, event or city"
                  value={localSearch}
                  maxLength={150}
                  onChange={(e) => setLocalSearch(e.target.value)}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="sr-only">Request stage</span>
                <select
                  className={fieldClass}
                  value={stage}
                  onChange={(e) => setStage(e.target.value as RequestStage)}
                >
                  {requestStages.map((s) => (
                    <option key={s} value={s}>
                      {requestStageLabel[s]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
          {query.isPlaceholderData ? (
            <p role="status">Searching requests…</p>
          ) : requests.length ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {requests.map((r) => (
                <EventSummaryCard
                  key={r.id}
                  request={r}
                  staff
                  customer={r.customer.name + " · " + r.customer.email}
                  onOpen={() => open(r)}
                />
              ))}
            </div>
          ) : (
            <div className={panelClass}>
              <h3 className="font-semibold">No matching requests</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {term || stage !== "ALL"
                  ? "Try another search or stage."
                  : "New customer event requests will appear here."}
              </p>
              {(term || stage !== "ALL") && (
                <Button
                  className="mt-3"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLocalSearch("");
                    setStage("ALL");
                  }}
                >
                  Clear request filters
                </Button>
              )}
            </div>
          )}
          {!query.isPlaceholderData && (page > 0 || data.hasNext) && (
            <Pagination
              page={page}
              hasNext={data.hasNext}
              setPage={(p) => {
                setPage(p);
                setSelected("");
              }}
            />
          )}
          {feature.data.communication && (
            <ClientInbox key={organizationId + ":" + userId} scope={scope} />
          )}
        </>
      )}
    </div>
  );
}
function AgencyEventDetail({
  request: r,
  customer,
  organizationId,
  userId,
  feature,
  section,
  select,
  canVerify,
  busy,
  act,
  back,
  refresh,
}: {
  request: RequestRecord;
  customer: { name: string; email: string; emailVerified: boolean };
  organizationId: string;
  userId: string;
  feature: Awaited<ReturnType<typeof clientWorkflowOptions>>;
  section: DetailSection;
  select: (s: DetailSection) => void;
  canVerify: boolean;
  busy: boolean;
  act: (fn: () => Promise<unknown>) => Promise<void>;
  back: () => void;
  refresh: () => Promise<void>;
}) {
  const converted = r.status === "CONVERTED" && !!r.event;
  const sections: { id: DetailSection; label: string }[] = [{ id: "brief", label: "Event brief" }];
  if (r.status !== "SUBMITTED" && (r.proposals.length || canQuote(r.status)))
    sections.push({ id: "quotation", label: "Quotation" });
  if (converted && feature.lifecycle) sections.push({ id: "delivery", label: "Event delivery" });
  if (converted && feature.serviceTracking)
    sections.push({ id: "arrangements", label: "Arrangements" });
  if (converted && feature.managedMode && (feature.payments?.demo || feature.payments?.manual))
    sections.push({ id: "installments", label: "Installments" });
  if (converted && feature.managedMode) sections.push({ id: "updates", label: "Shared updates" });
  if (feature.communication) sections.push({ id: "messages", label: "Messages" });
  const current = sections.some((s) => s.id === section) ? section : "brief";
  return (
    <>
      <Button size="sm" variant="ghost" onClick={back}>
        <ArrowLeft size={16} /> Back to request queue
      </Button>
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold break-words">{r.title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {customer.name} · {r.eventType} · {r.city}
          </p>
        </div>
        <JourneyStatus request={r} staff />
      </div>
      <JourneyProgress request={r} staff />
      <DetailNav sections={sections} active={current} select={select} />
      {current === "brief" && (
        <DetailPane>
          <RequestDetails request={r} hideHeading customerView={false} />
          <div className="rounded-lg bg-muted/60 p-4 text-sm break-words space-y-1">
            <h3 className="font-semibold">Customer contact · internal only</h3>
            <p>
              {customer.name} · {customer.email} {!customer.emailVerified && "(email not verified)"}
            </p>
            {r.phone && <p>Phone: {r.phone}</p>}
          </div>
          {(r.status === "SUBMITTED" || r.status === "APPROVED" || converted) && (
            <AgencyActions key={r.id + r.status} request={r} busy={busy} act={act} />
          )}
          {canQuote(r.status) && (
            <Button onClick={() => select("quotation")}>
              {r.proposals.length ? "Review quotation" : "Prepare quotation"}{" "}
              <ArrowRight size={16} />
            </Button>
          )}
        </DetailPane>
      )}
      {current === "quotation" && (
        <DetailPane>
          <h3 className="text-lg font-semibold">Quotation management</h3>
          {r.proposals.map((p, i) =>
            i === 0 ? (
              <QuoteDetails key={p.id} request={r} proposal={p} />
            ) : (
              <details key={p.id} className="rounded border p-3">
                <summary className="cursor-pointer text-sm font-medium">
                  Previous quotation · version {p.version}
                </summary>
                <div className="mt-3">
                  <QuoteDetails request={r} proposal={p} />
                </div>
              </details>
            ),
          )}
          <AgencyActions
            key={r.id + r.status + (r.proposals[0]?.id ?? "")}
            request={r}
            busy={busy}
            act={act}
          />
        </DetailPane>
      )}
      {current === "delivery" && (
        <AgencyLifecycle
          key={r.id}
          requestId={r.id}
          organizationId={organizationId}
          userId={userId}
          refresh={refresh}
          select={select}
        />
      )}
      {current === "arrangements" && (
        <AgencyDelivery requestId={r.id} organizationId={organizationId} userId={userId} />
      )}
      {current === "installments" && (
        <EventPayments
          requestId={r.id}
          userId={userId}
          organizationId={organizationId}
          agency
          canVerify={canVerify}
          flags={feature.payments}
        />
      )}
      {current === "updates" && (
        <ClientPublications
          expanded
          agency
          requestId={r.id}
          organizationId={organizationId}
          userId={userId}
        />
      )}
      {current === "messages" && (
        <ClientConversation
          expanded
          scope={{ side: "AGENCY", userId, organizationId }}
          requestId={r.id}
        />
      )}
    </>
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
                ? "Prepare revised quotation"
                : "Prepare quotation"}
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
            Create event from accepted quotation
          </Button>
        )}
        {r.status === "CONVERTED" && (
          <Button asChild variant="outline">
            <Link to="/app/$module" params={{ module: "events" }}>
              Open internal events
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
          <h4 className="font-semibold">Quotation line items</h4>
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
            Send quotation to customer
          </Button>
        </form>
      )}
    </div>
  );
}
