import { DemoCheckout, EventPayments, checkoutPath, type PaymentFlags } from "./client-payments";
import type { InstallmentInput } from "@/lib/client-payments";
import { ClientPublications } from "./client-publications";
import { ClientInbox, ClientConversation, communicationKey } from "./client-communication";
import { CustomerDelivery } from "./client-service-plan";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  MessageSquare,
  Wallet,
  Plus,
  CheckCircle2,
} from "lucide-react";
import { readBudget, discardBudget, budgetNotes } from "@/lib/budget-draft";
import { journey } from "@/lib/client-journey";
import {
  DetailNav,
  DetailPane,
  EventSummaryCard,
  JourneyProgress,
  JourneyStatus,
  type DetailSection,
} from "./client-journey";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { signOutCurrentSession } from "@/lib/session.functions";
import { accessOptions } from "@/lib/access.functions";
import {
  createClientRequest,
  decideClientProposal,
  listMyRequests,
} from "@/lib/client-workflow.functions";
import {
  EVENT_TYPES,
  SERVICE_OPTIONS,
  formatMoney,
  indiaDate,
  parseRupees,
} from "@/lib/client-workflow";
import {
  ErrorNotice,
  Field,
  Pagination,
  QuoteDetails,
  RequestDetails,
  fieldClass,
  panelClass,
  type RequestRecord,
} from "./client-workflow-ui";
import type { CurrentUserContext } from "@/lib/auth.functions";

export function ClientPortal({
  user,
  enabled,
  serviceTracking = false,
  communication = false,
  agency,
  managedMode = false,
  initialSignup = false,
  payments = { demo: false, manual: false },
  demoTarget,
}: {
  user: CurrentUserContext | null;
  enabled: boolean;
  serviceTracking?: boolean;
  communication?: boolean;
  agency: string;
  managedMode?: boolean;
  initialSignup?: boolean;
  payments?: PaymentFlags;
  demoTarget?: InstallmentInput;
}) {
  const [error, setError] = useState<unknown>(null);
  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link to="/" aria-label="Utsav home">
            <img src="/utsav-horizontal-logo-navbar.svg" width={150} height={54} alt="Utsav" />
          </Link>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {user && <span className="font-medium">{user.name}</span>}
            {user?.activeOrganizationId && !managedMode && (
              <Link className="underline underline-offset-4" to="/app">
                Agency workspace
              </Link>
            )}
            <Link className="underline underline-offset-4" to="/">
              Back to website
            </Link>
            {user && (
              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  try {
                    await signOutCurrentSession();
                    discardBudget();
                    location.replace(location.pathname + location.search);
                  } catch (e) {
                    setError(e);
                  }
                }}
              >
                Sign out
              </Button>
            )}
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-6 px-5 py-8 md:py-12">
        <header>
          <p className="text-sm font-semibold text-primary">UTSAV · CUSTOMER PORTAL</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
            {managedMode ? "Your events" : "Plan your event with an agency"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-muted-foreground">
            {managedMode
              ? "Plan a gathering, review your quotation and stay connected as Utsav coordinates the arrangements."
              : "Share your date, location, budget and service requirements. Review the agency’s proposal and follow the event once it is accepted."}
          </p>
        </header>
        <ErrorNotice error={error} />
        {!enabled ? (
          <section className={panelClass}>
            <h2 className="text-lg font-semibold">Client intake is not yet available</h2>
            <p className="mt-2 text-sm">Contact Utsav or your event agency about access.</p>
            <Link to="/contact" className="mt-3 inline-block underline underline-offset-4">
              Contact Utsav
            </Link>
          </section>
        ) : user && demoTarget && payments.demo ? (
          <DemoCheckout
            key={user.id + demoTarget.installmentId}
            userId={user.id}
            target={demoTarget}
          />
        ) : user ? (
          <CustomerRequests
            key={user.id + ":" + agency}
            user={user}
            agency={agency}
            serviceTracking={serviceTracking}
            communication={communication}
            managedMode={managedMode}
            payments={payments}
          />
        ) : (
          <CustomerAccess
            agency={agency}
            initialSignup={initialSignup}
            {...(payments.demo && demoTarget ? { demoTarget } : {})}
          />
        )}
      </div>
      <footer className="mx-auto max-w-6xl px-5 pb-8 text-sm text-muted-foreground">
        <Link to="/privacy" className="underline">
          Privacy
        </Link>{" "}
        ·{" "}
        <Link to="/terms" className="underline">
          Terms
        </Link>
      </footer>
    </main>
  );
}
function CustomerAccess({
  agency,
  initialSignup = false,
  demoTarget,
}: {
  agency: string;
  initialSignup?: boolean;
  demoTarget?: InstallmentInput;
}) {
  const [signup, setSignup] = useState(initialSignup);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const flags = useQuery({
    queryKey: ["client-access-options"],
    queryFn: () => accessOptions(),
    retry: false,
  });
  const callback = () =>
    location.origin +
    (demoTarget
      ? checkoutPath(demoTarget.requestId, demoTarget.installmentId)
      : "/client" + (agency ? "?agency=" + encodeURIComponent(agency) : ""));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const data = new FormData(e.currentTarget),
      email = String(data.get("email")).trim().toLowerCase(),
      password = String(data.get("password"));
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      if (signup) {
        const res = await authClient.signUp.email({
          name: String(data.get("name")).trim(),
          email,
          password,
          callbackURL: callback(),
        });
        if (res.error)
          throw new Error(
            "Could not create the account. Check your details or sign in if you already have one.",
          );
        if (!res.data?.token) {
          setMessage("Check your inbox to verify your email, then sign in to the customer portal.");
          return;
        }
      } else {
        const res = await authClient.signIn.email({ email, password });
        if (res.error)
          throw new Error(
            res.error.code === "EMAIL_NOT_VERIFIED"
              ? "Verify your email before signing in."
              : "Sign-in failed. Check your email and password.",
          );
      }
      location.replace(callback());
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className={panelClass + " space-y-4"}>
        <h2 className="text-2xl font-semibold">
          {signup ? "Create customer account" : "Sign in to your customer account"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Your account gives you private access to your event requests, quotations and updates.
        </p>
        <form className="space-y-3" onSubmit={submit}>
          {signup && (
            <Field label="Full name">
              <input
                name="name"
                autoComplete="name"
                required
                minLength={2}
                maxLength={120}
                className={fieldClass}
              />
            </Field>
          )}
          <Field label="Email">
            <input
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
              className={fieldClass}
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              name="password"
              autoComplete={signup ? "new-password" : "current-password"}
              required
              minLength={signup ? 12 : 1}
              maxLength={128}
              className={fieldClass}
            />
          </Field>
          {signup && (
            <p className="text-sm text-muted-foreground">
              Use at least 12 characters. By creating an account you agree to the{" "}
              <Link to="/terms" className="underline">
                Terms
              </Link>{" "}
              and{" "}
              <Link to="/privacy" className="underline">
                Privacy Policy
              </Link>
              .
            </p>
          )}
          <ErrorNotice error={error} />
          {message && (
            <p role="status" className="rounded bg-muted p-3 text-sm">
              {message}
            </p>
          )}
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Please wait…" : signup ? "Create customer account" : "Sign in"}
          </Button>
        </form>
        {flags.data?.google && (
          <Button
            variant="outline"
            className="w-full"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await authClient.signIn.social({
                  provider: "google",
                  callbackURL: callback(),
                });
                if (res.error) throw new Error("Google sign-in could not start.");
              } catch (e) {
                setError(e);
                setBusy(false);
              }
            }}
          >
            Continue with Google
          </Button>
        )}
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => {
              setSignup((v) => !v);
              setError(null);
              setMessage("");
            }}
          >
            {signup ? "Already have an account? Sign in" : "New customer? Create an account"}
          </button>
          <a href="/login?mode=forgot" className="underline underline-offset-4">
            Forgot password?
          </a>
        </div>
      </section>
      <section className={panelClass + " space-y-3"}>
        <img
          src="/utsav-wedding.webp"
          alt="Wedding event setup"
          className="aspect-[2/1] w-full rounded-lg object-cover"
          width={800}
          height={400}
        />
        <h2 className="text-xl font-semibold">From brief to execution</h2>
        <ol className="space-y-3 text-sm">
          <li>
            <strong>1. Share your requirements</strong>
            <p className="text-muted-foreground">
              Event type, timing, city, guests, services and budget.
            </p>
          </li>
          <li>
            <strong>2. Review a proposal</strong>
            <p className="text-muted-foreground">
              See a breakdown of prices and request changes if needed.
            </p>
          </li>
          <li>
            <strong>3. Track your event</strong>
            <p className="text-muted-foreground">
              Once your quotation is accepted, Utsav coordinates arrangements and shares updates
              here.
            </p>
          </li>
        </ol>
      </section>
    </div>
  );
}
function CustomerRequests({
  user,
  agency,
  serviceTracking,
  communication,
  managedMode = false,
  payments = { demo: false, manual: false },
}: {
  user: CurrentUserContext;
  agency: string;
  serviceTracking: boolean;
  communication: boolean;
  managedMode?: boolean;
  payments?: PaymentFlags;
}) {
  const [page, setPage] = useState(0);
  const [show, setShow] = useState(false);
  const [selected, setSelected] = useState("");
  const [section, setSection] = useState<DetailSection>("brief");
  const [draft, setDraft] = useState<ReturnType<typeof readBudget>>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const scope = { side: "CUSTOMER" as const, userId: user.id };
  const key = ["my-client-requests", user.id, agency, page];
  const query = useQuery({
    queryKey: key,
    queryFn: () => listMyRequests({ data: { page, agency } }),
    retry: false,
  });
  useEffect(() => {
    const saved = readBudget();
    if (saved) {
      setDraft(saved);
      setShow(true);
    }
  }, []);
  async function refresh() {
    await qc.invalidateQueries({ queryKey: ["my-client-requests", user.id] });
    if (communication) await qc.invalidateQueries({ queryKey: communicationKey(scope) });
  }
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
  function open(r: RequestRecord) {
    setSelected(r.id);
    setSection(r.status === "PROPOSAL_SENT" ? "quotation" : "brief");
    setShow(false);
    setError(null);
    setNotice("");
  }
  if (query.isPending)
    return (
      <div className={panelClass} role="status">
        Loading your events…
      </div>
    );
  if (query.isError || !query.data)
    return (
      <div className="space-y-3">
        <ErrorNotice error={query.error} />
        <Button variant="outline" onClick={() => query.refetch()}>
          Retry
        </Button>
      </div>
    );
  const data = query.data;
  const active = data.items.find((r) => r.id === selected);
  const first = page === 0 && data.items.length === 0;
  const start = () => {
    setShow(true);
    setSelected("");
    setNotice("");
    setError(null);
  };
  const back = () => {
    setShow(false);
    setSelected("");
    setError(null);
    setNotice("");
  };
  const newForm = show && data.agency;
  return (
    <div className="space-y-5">
      {notice && (
        <p
          role="status"
          className="flex gap-2 items-center rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900"
        >
          <CheckCircle2 size={18} />
          {notice}
        </p>
      )}
      <ErrorNotice error={error} />
      {newForm ? (
        <>
          <Button variant="ghost" size="sm" onClick={back}>
            <ArrowLeft size={16} /> Back to my events
          </Button>
          <DetailPane>
            <h2 className="text-2xl font-semibold">Tell us about your event</h2>
            <p className="text-sm text-muted-foreground">
              Share your requirements to receive a personalised quotation. You can review it before
              accepting anything.
            </p>
            {draft && (
              <div className="flex flex-wrap gap-3 justify-between items-center rounded-lg bg-muted p-3 text-sm">
                <span>
                  Your budget estimate has been imported. Review and edit before submitting.
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    discardBudget();
                    setDraft(null);
                  }}
                >
                  Discard estimate
                </Button>
              </div>
            )}
            <RequestForm
              key={data.agency!.slug + (draft ? "-estimate" : "-blank")}
              agency={data.agency!.slug}
              draft={draft}
              onCreated={async (id) => {
                discardBudget();
                setDraft(null);
                setShow(false);
                setPage(0);
                setSelected(id);
                setSection("brief");
                setNotice("Your event request has been submitted. Utsav will review your brief.");
                await refresh();
              }}
            />
          </DetailPane>
        </>
      ) : active ? (
        <CustomerEventDetail
          key={active.id}
          request={active}
          userId={user.id}
          managedMode={managedMode}
          serviceTracking={serviceTracking}
          communication={communication}
          payments={payments}
          section={section}
          select={setSection}
          back={back}
          busy={busy}
          act={act}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-2xl font-semibold">
              Welcome{user.name.trim() ? ", " + user.name.trim().split(/\s+/)[0] : ""}
            </h2>
            {!first && data.agency && (
              <Button onClick={start}>
                <Plus size={16} /> Plan another event
              </Button>
            )}
          </div>
          {first ? (
            <section className="overflow-hidden rounded-2xl border bg-card shadow-sm grid md:grid-cols-[1.2fr_0.8fr]">
              <div className="space-y-5 p-6 md:p-9">
                <p className="text-sm font-semibold text-primary uppercase tracking-wider">
                  Your next celebration
                </p>
                <h2 className="text-3xl font-semibold tracking-tight">
                  Let's plan your first event.
                </h2>
                <p className="leading-relaxed text-muted-foreground">
                  Tell us your event type, date, location, guests and budget. Utsav will review your
                  brief, share a quotation and coordinate the agreed services.
                </p>
                {data.agency ? (
                  <Button size="lg" onClick={start}>
                    Plan my event <ArrowRight size={18} />
                  </Button>
                ) : (
                  <p className="text-sm font-medium">
                    New requests are currently unavailable.{" "}
                    <Link className="underline" to="/contact">
                      Contact Utsav
                    </Link>
                    .
                  </p>
                )}
                <p className="text-sm text-muted-foreground">
                  No charge to submit a request. No booking is confirmed until arrangements are
                  agreed.
                </p>
                <div className="grid gap-3 sm:grid-cols-3 border-t pt-4 text-sm">
                  {[
                    ["1. Share your brief", ClipboardCheck],
                    ["2. Review quotation", Wallet],
                    ["3. Track arrangements", CalendarDays],
                  ].map(([label, Icon]) => {
                    const I = Icon as typeof ClipboardCheck;
                    return (
                      <div key={String(label)} className="space-y-2">
                        <I className="text-primary" size={22} />
                        <p className="font-medium">{String(label)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
              <img
                src="/utsav-wedding.webp"
                alt="Decorated wedding venue"
                width={831}
                height={465}
                className="h-56 w-full object-cover md:h-full"
              />
            </section>
          ) : (
            <>
              {!data.agency && (
                <p className="rounded-lg border bg-card p-3 text-sm">
                  New events are temporarily closed. Your existing requests remain available.
                </p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xl font-semibold">My events</h3>
                <Button variant="outline" size="sm" onClick={refresh}>
                  Refresh
                </Button>
              </div>
              {data.items.length ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {data.items.map((r) => (
                    <EventSummaryCard key={r.id} request={r} onOpen={() => open(r)} />
                  ))}
                </div>
              ) : (
                <p className={panelClass}>No more events on this page.</p>
              )}
              {(page > 0 || data.hasNext) && (
                <Pagination page={page} hasNext={data.hasNext} setPage={setPage} />
              )}
            </>
          )}
          {communication && !first && <ClientInbox scope={scope} />}
        </>
      )}
      {active && communication && <ClientInbox scope={scope} />}
    </div>
  );
}
function CustomerEventDetail({
  request: r,
  userId,
  managedMode,
  serviceTracking,
  communication,
  payments,
  section,
  select,
  back,
  busy,
  act,
}: {
  request: RequestRecord;
  userId: string;
  managedMode: boolean;
  serviceTracking: boolean;
  communication: boolean;
  payments: PaymentFlags;
  section: DetailSection;
  select: (s: DetailSection) => void;
  back: () => void;
  busy: boolean;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const converted = r.status === "CONVERTED" && !!r.event,
    sections: { id: DetailSection; label: string }[] = [{ id: "brief", label: "Overview" }];
  if (r.proposals.length) sections.push({ id: "quotation", label: "Quotation" });
  if (converted && serviceTracking) sections.push({ id: "arrangements", label: "Arrangements" });
  if (converted && managedMode && (payments.demo || payments.manual))
    sections.push({ id: "installments", label: "Installments" });
  if (converted && managedMode) sections.push({ id: "updates", label: "Shared updates" });
  if (communication) sections.push({ id: "messages", label: "Messages" });
  const current = sections.some((s) => s.id === section) ? section : "brief";
  return (
    <>
      <Button variant="ghost" size="sm" onClick={back}>
        <ArrowLeft size={16} /> All my events
      </Button>
      <div className="flex flex-wrap justify-between items-start gap-3">
        <div>
          <h2 className="text-2xl sm:text-3xl font-semibold break-words">{r.title}</h2>
          <p className="text-sm text-muted-foreground mt-1">
            {r.eventType} · {r.city}
          </p>
        </div>
        <JourneyStatus request={r} />
      </div>
      <JourneyProgress request={r} />
      <DetailNav sections={sections} active={current} select={select} />
      {current === "brief" && (
        <DetailPane>
          <RequestDetails request={r} customerView={managedMode} hideHeading />
          {r.status === "PROPOSAL_SENT" && (
            <Button onClick={() => select("quotation")}>
              Review quotation <ArrowRight size={16} />
            </Button>
          )}
          {converted &&
            managedMode &&
            (r.event?.status === "COMPLETED" || r.event?.status === "CANCELLED") && (
              <div className="rounded-lg border bg-muted/40 p-4 space-y-2">
                <h3 className="font-semibold">
                  {r.event.status === "COMPLETED"
                    ? "Your event is complete"
                    : "Your event has been cancelled"}
                </h3>
                <p className="text-sm text-muted-foreground">
                  Review your shared event records and contact UTSAV with any follow-up questions.
                  Delivery status does not settle installments.
                </p>
                <Button variant="outline" onClick={() => select("updates")}>
                  {r.event.status === "COMPLETED"
                    ? "View handover & reports"
                    : "View shared updates"}{" "}
                  <ArrowRight size={16} />
                </Button>
              </div>
            )}
          {converted && serviceTracking && (
            <Button variant="outline" onClick={() => select("arrangements")}>
              View arrangements <ArrowRight size={16} />
            </Button>
          )}
        </DetailPane>
      )}
      {current === "quotation" && (
        <DetailPane>
          <h3 className="text-lg font-semibold">Your quotation</h3>
          {r.proposals.map((p, i) => (
            <div key={p.id} className="space-y-3">
              {i === 0 ? (
                <QuoteDetails request={r} proposal={p} />
              ) : (
                <details className="rounded border p-3">
                  <summary className="cursor-pointer text-sm font-medium">
                    Previous quotation · version {p.version}
                  </summary>
                  <div className="mt-3">
                    <QuoteDetails request={r} proposal={p} />
                  </div>
                </details>
              )}
              {i === 0 && p.status === "SENT" && r.status === "PROPOSAL_SENT" && (
                <QuoteDecision request={r} proposal={p} busy={busy} act={act} />
              )}
            </div>
          ))}
        </DetailPane>
      )}
      {current === "arrangements" && (
        <CustomerDelivery requestId={r.id} userId={userId} initialOpen />
      )}
      {current === "installments" && (
        <EventPayments requestId={r.id} userId={userId} flags={payments} />
      )}
      {current === "updates" && <ClientPublications expanded requestId={r.id} userId={userId} />}
      {current === "messages" && (
        <ClientConversation expanded scope={{ side: "CUSTOMER", userId }} requestId={r.id} />
      )}
    </>
  );
}

function RequestForm({
  agency,
  draft,
  onCreated,
}: {
  agency: string;
  draft: ReturnType<typeof readBudget>;
  onCreated: (id: string) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [services, setServices] = useState<string[]>([]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget),
      s = (name: string) => String(f.get(name) || "");
    setBusy(true);
    setError(null);
    try {
      const created = await createClientRequest({
        data: {
          agency,
          title: s("title"),
          eventType: s("type") as (typeof EVENT_TYPES)[number],
          startAt: indiaDate(s("start")),
          endAt: indiaDate(s("end")),
          city: s("city"),
          venueName: s("venue"),
          guestCount: Number(s("guests")),
          budgetPaise: parseRupees(s("budget")),
          services: services as (typeof SERVICE_OPTIONS)[number][],
          notes: s("notes"),
          phone: s("phone"),
        },
      });
      await onCreated(created.id);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-5 border-t border-border pt-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Event name">
          <input
            name="title"
            required
            minLength={2}
            maxLength={160}
            placeholder="e.g. Family wedding"
            className={fieldClass}
          />
        </Field>
        <Field label="Event type">
          <select
            name="type"
            required
            defaultValue={
              draft?.eventType === "Campus fest" ? "College event" : draft?.eventType || ""
            }
            className={fieldClass}
          >
            <option value="" disabled>
              Select event type
            </option>
            {EVENT_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Starts (India time)">
          <input name="start" type="datetime-local" required className={fieldClass} />
        </Field>
        <Field label="Ends (India time)">
          <input name="end" type="datetime-local" required className={fieldClass} />
        </Field>
        <Field label="City">
          <input
            name="city"
            required
            minLength={2}
            maxLength={100}
            defaultValue={draft?.city ?? ""}
            placeholder="Ahmedabad"
            className={fieldClass}
          />
        </Field>
        <Field label="Venue (optional)">
          <input
            name="venue"
            maxLength={180}
            placeholder="Leave blank if undecided"
            className={fieldClass}
          />
        </Field>
        <Field label="Expected guests">
          <input
            type="number"
            name="guests"
            defaultValue={draft?.guests ?? ""}
            min={1}
            max={100000}
            step={1}
            required
            className={fieldClass}
          />
        </Field>
        <Field label="Maximum target budget (₹)">
          <input
            name="budget"
            defaultValue={draft?.total != null ? String(draft.total) : ""}
            inputMode="decimal"
            placeholder="5,00,000"
            required
            className={fieldClass}
          />
        </Field>
        <Field label="Contact number (optional)">
          <input name="phone" type="tel" autoComplete="tel" maxLength={25} className={fieldClass} />
        </Field>
      </div>
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Services needed (choose at least one)</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {SERVICE_OPTIONS.map((service) => (
            <label
              key={service}
              className="flex items-center gap-3 rounded-lg border border-border p-3 text-sm has-[:checked]:border-primary"
            >
              <input
                type="checkbox"
                checked={services.includes(service)}
                onChange={(e) =>
                  setServices((s) =>
                    e.target.checked ? [...s, service] : s.filter((v) => v !== service),
                  )
                }
                className="size-4 accent-primary"
              />
              {service}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Additional requirements (optional)">
        <textarea
          name="notes"
          defaultValue={draft ? "Budget estimate preferences: " + budgetNotes(draft) : ""}
          rows={4}
          maxLength={3000}
          className={fieldClass}
          placeholder="Guest preferences, food requirements, theme, accessibility, scope…"
        />
      </Field>
      <p className="text-sm text-muted-foreground">
        Your details are shared with Utsav to prepare your quotation. Only include information
        necessary for planning; never share passwords, banking details or confidential documents.
      </p>
      <ErrorNotice error={error} />
      <Button disabled={busy || services.length === 0} type="submit">
        {busy ? "Submitting…" : "Submit event request"}
      </Button>
    </form>
  );
}
function QuoteDecision({
  request: r,
  proposal: p,
  busy,
  act,
}: {
  request: RequestRecord;
  proposal: RequestRecord["proposals"][number];
  busy: boolean;
  act: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [agree, setAgree] = useState(false);
  const [over, setOver] = useState(false);
  const [revision, setRevision] = useState(false);
  const [note, setNote] = useState("");
  const expired = Date.parse(String(p.validUntil)) <= Date.now();
  if (expired)
    return (
      <p className="text-sm text-muted-foreground">
        This proposal has expired. Ask your agency to send a new one.
      </p>
    );
  return (
    <div className="space-y-3 rounded-lg bg-muted/60 p-4">
      <label className="flex items-start gap-2 text-sm">
        <input
          className="mt-1 size-4 accent-primary"
          type="checkbox"
          checked={agree}
          onChange={(e) => setAgree(e.target.checked)}
        />
        I have reviewed the scope and total of {formatMoney(p.totalPaise)}. Accepting the quotation
        does not confirm a booking or transfer money.
      </label>
      {p.totalPaise > r.budgetPaise && (
        <label className="flex items-start gap-2 text-sm">
          <input
            className="mt-1 size-4 accent-primary"
            type="checkbox"
            checked={over}
            onChange={(e) => setOver(e.target.checked)}
          />
          I accept the quoted price above my requested budget.
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={busy || !agree || (p.totalPaise > r.budgetPaise && !over)}
          onClick={() =>
            act(() =>
              decideClientProposal({
                data: {
                  requestId: r.id,
                  proposalId: p.id,
                  decision: "approve",
                  acceptOverBudget: over,
                  note: "",
                },
              }),
            )
          }
        >
          Accept quotation
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => setRevision((v) => !v)}>
          Request changes
        </Button>
      </div>
      {revision && (
        <form
          className="space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            void act(() =>
              decideClientProposal({
                data: {
                  requestId: r.id,
                  proposalId: p.id,
                  decision: "revise",
                  note,
                  acceptOverBudget: false,
                },
              }),
            );
          }}
        >
          <Field label="What should the agency change?">
            <textarea
              className={fieldClass}
              required
              minLength={3}
              maxLength={1000}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </Field>
          <Button disabled={busy} type="submit">
            Send revision request
          </Button>
        </form>
      )}
    </div>
  );
}
