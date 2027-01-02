import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { deliveryCounts, SERVICE_STATUSES, serviceUpdateSchema } from "@/lib/client-services";
import { formatDate, workflowLabel } from "@/lib/client-workflow";
import {
  getAgencyServicePlan,
  getMyServicePlan,
  saveClientService,
  startClientServicePlan,
} from "@/lib/client-workflow.functions";
import type { AgencyServicePlan, CustomerServicePlan } from "@/lib/client-services.server";
import { ErrorNotice, Field, Status, fieldClass } from "./client-workflow-ui";

const sectionClass = "space-y-4 rounded-lg border border-border bg-background/60 p-4";
function ServiceProgress({ items }: { items: CustomerServicePlan["items"] }) {
  const { total, completed, blocked, excluded } = deliveryCounts(items);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="font-medium">
          {completed} of {total} services completed
        </span>
        {excluded > 0 && <span>{excluded} outside approved scope</span>}
        {blocked > 0 && (
          <span className="font-medium text-amber-900 dark:text-amber-300">
            {blocked} need attention
          </span>
        )}
      </div>
      <progress
        className="block h-2.5 w-full accent-primary"
        max={total || 1}
        value={completed}
        aria-label="Services completed"
      />
    </div>
  );
}
function dateValue(date: Date | string | null) {
  return date ? new Date(date).toISOString().slice(0, 10) : "";
}
function dateLabel(date: Date | string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(date),
  );
}
export function CustomerDelivery({
  requestId,
  userId,
  initialOpen = false,
}: {
  requestId: string;
  userId: string;
  initialOpen?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const query = useQuery({
    queryKey: ["customer-service-plan", userId, requestId],
    queryFn: () => getMyServicePlan({ data: { requestId } }),
    enabled: open,
    retry: false,
    refetchOnMount: "always",
  });
  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-base font-semibold">Service delivery</h4>
        <Button
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Hide service progress" : "View service progress"}
        </Button>
      </div>
      {open && (
        <>
          {query.isPending && (
            <p role="status" className="text-sm">
              Loading service progress…
            </p>
          )}
          {query.isError && <ErrorNotice error={query.error} />}
          {query.data && (
            <>
              {["CANCELLED", "COMPLETED"].includes(query.data.eventStatus) && (
                <p role="status" className="rounded bg-muted p-3 text-sm font-medium">
                  The event is closed. Previous service updates are retained for reference.
                </p>
              )}
              {query.data.items.length ? (
                <>
                  <ServiceProgress items={query.data.items} />
                  <p className="text-sm text-muted-foreground">
                    Updates are published by your agency. The approved quotation defines your agreed
                    scope; a service status is not a payment or booking receipt.
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {query.data.items.map((item) => (
                      <article
                        className="space-y-2 rounded-lg border border-border bg-card p-3"
                        key={item.id}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h5 className="font-medium">{item.service}</h5>
                          <Status value={item.status} />
                        </div>
                        {item.targetDate && (
                          <p className="text-sm">Target: {dateLabel(item.targetDate)}</p>
                        )}
                        {item.customerUpdate && (
                          <p className="whitespace-pre-wrap break-words text-sm">
                            {item.customerUpdate}
                          </p>
                        )}
                        <p className="text-sm text-muted-foreground">
                          Updated {formatDate(item.updatedAt)} IST
                        </p>
                      </article>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Your agency has not started the service plan yet.
                </p>
              )}
            </>
          )}
          <Button
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            Refresh progress
          </Button>
        </>
      )}
    </section>
  );
}

export function AgencyDelivery({
  requestId,
  organizationId,
  userId,
}: {
  requestId: string;
  organizationId: string;
  userId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const query = useQuery({
    queryKey: ["agency-service-plan", organizationId, userId, requestId],
    queryFn: () => getAgencyServicePlan({ data: { requestId } }),
    retry: false,
    refetchOnMount: "always",
  });
  return (
    <section className={sectionClass}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-base font-semibold">Service delivery plan</h4>
        <Button
          variant="outline"
          size="sm"
          disabled={query.isFetching || busy}
          onClick={() => query.refetch()}
        >
          Refresh plan
        </Button>
      </div>
      {query.isPending && (
        <p role="status" className="text-sm">
          Loading service plan…
        </p>
      )}
      {query.isError && <ErrorNotice error={query.error} />}
      <ErrorNotice error={error} />
      {query.data && (
        <>
          {["CANCELLED", "COMPLETED"].includes(query.data.eventStatus) && (
            <p role="status" className="rounded bg-muted p-3 text-sm">
              Event closed. The service plan is read-only.
            </p>
          )}
          {!query.data.items.length ? (
            <>
              <p className="text-sm text-muted-foreground">
                Create a checklist from the requested services for this existing event. The approved
                proposal defines the scope.
              </p>
              <Button
                disabled={
                  busy ||
                  query.isFetching ||
                  ["CANCELLED", "COMPLETED"].includes(query.data.eventStatus)
                }
                onClick={async () => {
                  setBusy(true);
                  setError(null);
                  try {
                    await startClientServicePlan({ data: { requestId } });
                    await query.refetch();
                  } catch (e) {
                    setError(e);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Initialize service plan
              </Button>
            </>
          ) : (
            <>
              <ServiceProgress items={query.data.items} />
              <p className="text-sm text-muted-foreground">
                Track agency delivery separately from operational costs. Link an existing event
                vendor in the Vendors workspace, or leave the service unassigned if handled
                in-house. Confirm services only after real-world arrangements are in place. Use Not
                in scope (with an explanation) for services excluded by the approved proposal.
              </p>
              <Link
                to="/app/$module"
                params={{ module: "vendors" }}
                className="inline-block text-sm font-medium underline underline-offset-4"
              >
                Manage event vendors
              </Link>
              {!query.data.engagements.length && (
                <p className="text-sm">No eligible event vendors linked yet.</p>
              )}
              {query.data.engagements.length === 100 && (
                <p className="text-sm">Showing the first 100 eligible event-vendor records.</p>
              )}
              {query.data.items.map((item) => (
                <ServiceEditor
                  key={item.id + ":" + item.version + ":" + item.eventVendorId}
                  item={item}
                  requestId={requestId}
                  choices={query.data.engagements}
                  locked={
                    query.isFetching || ["CANCELLED", "COMPLETED"].includes(query.data.eventStatus)
                  }
                  onSaved={async () => {
                    await query.refetch();
                  }}
                />
              ))}
            </>
          )}
        </>
      )}
    </section>
  );
}
function ServiceEditor({
  item,
  requestId,
  choices,
  locked,
  onSaved,
}: {
  item: AgencyServicePlan["items"][number];
  requestId: string;
  choices: AgencyServicePlan["engagements"];
  locked: boolean;
  onSaved: () => Promise<void>;
}) {
  const [status, setStatus] = useState(item.status);
  const [date, setDate] = useState(dateValue(item.targetDate));
  const [update, setUpdate] = useState(item.customerUpdate ?? "");
  const [vendorId, setVendorId] = useState(item.eventVendorId ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (locked || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = serviceUpdateSchema.parse({
        requestId,
        serviceId: item.id,
        version: item.version,
        status,
        targetDate: date,
        customerUpdate: update,
        eventVendorId: vendorId,
      });
      await saveClientService({ data });
      await onSaved();
    } catch (error) {
      setError(error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="space-y-3 rounded-lg border border-border bg-card p-3" onSubmit={submit}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h5 className="font-semibold">{item.service}</h5>
        <Status value={item.status} />
      </div>
      {item.unavailableEngagement && (
        <p className="text-sm text-amber-900 dark:text-amber-300">
          The previous engagement is no longer eligible. Check the vendor and update this service.
        </p>
      )}
      <fieldset className="space-y-3" disabled={busy || locked}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Delivery status">
            <select
              className={fieldClass}
              value={status}
              onChange={(e) => setStatus(e.target.value as typeof status)}
            >
              {SERVICE_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {workflowLabel(s)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Target date (optional)">
            <input
              type="date"
              className={fieldClass}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Event vendor (internal only)">
          <select
            className={fieldClass}
            value={vendorId}
            onChange={(e) => setVendorId(e.target.value)}
          >
            <option value="">Unassigned / agency-managed</option>
            {choices.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vendor.name} · {v.vendor.category} · {workflowLabel(v.status)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Update visible to customer">
          <textarea
            className={fieldClass}
            maxLength={600}
            rows={2}
            placeholder="e.g. Menu tasting scheduled for Saturday"
            value={update}
            onChange={(e) => setUpdate(e.target.value)}
            required={["CONFIRMED", "IN_PROGRESS", "COMPLETED", "BLOCKED", "NOT_IN_SCOPE"].includes(
              status,
            )}
          />
        </Field>
        <p className="text-sm text-muted-foreground">
          Do not include vendor contact details, purchase costs or private notes.
        </p>
        <ErrorNotice error={error} />
        <Button type="submit" size="sm" disabled={busy || locked}>
          {busy ? "Saving…" : "Save service update"}
        </Button>
      </fieldset>
    </form>
  );
}
