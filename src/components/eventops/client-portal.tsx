import { DemoCheckout, EventPayments, checkoutPath, type PaymentFlags } from "./client-payments";
import type { InstallmentInput } from "@/lib/client-payments";
import { ClientPublications } from "./client-publications";
import { ClientInbox, ClientConversation, communicationKey } from "./client-communication";
import { CustomerDelivery } from "./client-service-plan";
import { useState, type FormEvent } from "react";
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
            {managedMode ? "Your UTSAV events" : "Plan your event with an agency"}
          </h1>
          <p className="mt-2 max-w-2xl text-base text-muted-foreground">
            {managedMode ? "Submit your requirements, review the quotation and follow progress. UTSAV handles the arrangements." : "Share your date, location, budget and service requirements. Review the agency’s proposal and follow the event once it is accepted."}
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
          <DemoCheckout key={user.id + demoTarget.installmentId} userId={user.id} target={demoTarget} />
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
          <CustomerAccess agency={agency} initialSignup={initialSignup} {...(payments.demo && demoTarget ? { demoTarget } : {})} />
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
function CustomerAccess({ agency, initialSignup = false, demoTarget }: { agency: string; initialSignup?: boolean; demoTarget?: InstallmentInput }) {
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
    location.origin + (demoTarget ? checkoutPath(demoTarget.requestId, demoTarget.installmentId) : "/client" + (agency ? "?agency=" + encodeURIComponent(agency) : ""));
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
          No agency workspace is required. Your requests are private to you and the agency you
          select.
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
              After the agency converts your accepted proposal into an event, follow its status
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
  if (query.isPending) return <p role="status">Loading your requests…</p>;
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
  return (
    <div className="space-y-5">
      {communication && <ClientInbox scope={scope} />}
      <section className={panelClass + " space-y-3"}>
        {data.agency ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{data.agency.name}</h2>
                <p className="text-sm text-muted-foreground">
                  Accepting event requests. Submitting a brief does not confirm a booking.
                </p>
              </div>
              <Button onClick={() => setShow((v) => !v)}>
                {show ? "Close form" : "Request an event"}
              </Button>
            </div>
            {show && (
              <RequestForm
                key={data.agency.slug}
                agency={data.agency.slug}
                onCreated={async () => {
                  setShow(false);
                  setPage(0);
                  await refresh();
                }}
              />
            )}
          </>
        ) : (
          <>
            <h2 className="font-semibold">{managedMode ? "New event requests unavailable" : "Request access from an agency"}</h2>
            <p className="text-sm text-muted-foreground">
              {managedMode ? "UTSAV is not accepting new requests at the moment. Contact support." : agency
                ? "This agency is not accepting new requests."
                : "Use the event-request link provided by your agency to start a new event."}{" "}
              You can still review existing requests below.
            </p>
          </>
        )}
      </section>
      <ErrorNotice error={error} />
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{managedMode ? "My events" : "My event requests"}</h2>
        <Button variant="outline" size="sm" onClick={() => refresh()}>
          Refresh
        </Button>
      </div>
      {!data.items.length && (
        <p className={panelClass + " text-sm text-muted-foreground"}>
          No event requests on this page.
        </p>
      )}
      {data.items.map((r, i) => (
        <section key={r.id} className={panelClass + " space-y-4"}>
          <RequestDetails request={r} customerView={managedMode} />
          {managedMode && r.status === "CONVERTED" && r.event && (payments.demo || payments.manual) && <EventPayments requestId={r.id} userId={user.id} flags={payments} />}
          {communication && <ClientConversation scope={scope} requestId={r.id} />}
          {managedMode && r.status === "CONVERTED" && r.event && <ClientPublications requestId={r.id} userId={user.id}/>}
          {serviceTracking && r.status === "CONVERTED" && r.event && (
            <CustomerDelivery requestId={r.id} userId={user.id} initialOpen={managedMode && i === 0} />
          )}

          {r.proposals.map((p) => (
            <div key={p.id} className="space-y-3">
              <QuoteDetails request={r} proposal={p} />
              {p.id === r.proposals[0]?.id &&
                p.status === "SENT" &&
                r.status === "PROPOSAL_SENT" && (
                  <QuoteDecision request={r} proposal={p} busy={busy} act={act} />
                )}
            </div>
          ))}
          {r.status === "APPROVED" && (
            <p className="rounded bg-muted p-3 text-sm">
              Your proposal is approved. Your agency must now create and confirm the event. No
              payment was taken.
            </p>
          )}
          {r.status === "REVISION_REQUESTED" && (
            <p className="text-sm text-muted-foreground">
              The agency can send a revised proposal. Refresh to check for updates.
            </p>
          )}
        </section>
      ))}
      <Pagination page={page} hasNext={data.hasNext} setPage={setPage} />
    </div>
  );
}
function RequestForm({ agency, onCreated }: { agency: string; onCreated: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [services, setServices] = useState<string[]>([]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget),
      s = (name: string) => String(f.get(name) || "");
    setBusy(true);
    setError(null);
    try {
      await createClientRequest({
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
      await onCreated();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="space-y-4 border-t border-border pt-4">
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
          <select name="type" required defaultValue="" className={fieldClass}>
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
          rows={4}
          maxLength={3000}
          className={fieldClass}
          placeholder="Guest preferences, food requirements, theme, accessibility, scope…"
        />
      </Field>
      <p className="text-sm text-muted-foreground">
        Your event details and contact information will be shared with this agency so it can prepare
        a proposal. Use sample details while evaluating the pilot; do not include confidential
        information.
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
        I have reviewed the scope and total of {formatMoney(p.totalPaise)}. This approval is not a
        payment or booking confirmation.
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
          Approve proposal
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
