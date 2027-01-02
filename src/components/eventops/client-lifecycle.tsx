import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getEventLifecycle, saveEventLifecycle } from "@/lib/client-lifecycle.functions";
import {
  lifecycleActionSchema,
  lifecycleTitle,
  type LifecycleAction,
} from "@/lib/client-lifecycle";
import { formatMoney, workflowLabel } from "@/lib/client-workflow";
import { DetailPane } from "./client-journey";
import { ErrorNotice, Field, fieldClass, Status } from "./client-workflow-ui";
import { workspaceQueryKeys } from "@/lib/workspace-query-keys";

const labels = {
  confirm: "Confirm event",
  start: "Start event",
  complete: "Complete & publish handover",
  cancel: "Cancel event",
};
export function AgencyLifecycle({
  requestId,
  organizationId,
  userId,
  refresh,
  select,
}: {
  requestId: string;
  organizationId: string;
  userId: string;
  refresh: () => Promise<void>;
  select: (section: "arrangements" | "updates" | "installments") => void;
}) {
  const queryClient = useQueryClient();
  const q = useQuery({
    queryKey: [...workspaceQueryKeys.tenant(organizationId), userId, "event-lifecycle", requestId],
    queryFn: () => getEventLifecycle({ data: { requestId } }),
    retry: false,
    refetchOnMount: "always",
  });
  const [action, setAction] = useState<LifecycleAction | null>(null);
  const [note, setNote] = useState("");
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState("");
  function choose(a: LifecycleAction) {
    setAction(a);
    setNote("");
    setAck(false);
    setError(null);
    setSuccess("");
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!q.data || !action || busy) return;
    setBusy(true);
    setError(null);
    try {
      const data = lifecycleActionSchema.parse({
        requestId,
        expectedStatus: q.data.status,
        action,
        update: note,
        acknowledged: ack,
      });
      await saveEventLifecycle({ data });
      setSuccess(lifecycleTitle[action] + " · customer update published.");
      setAction(null);
      setNote("");
      setAck(false);
      await Promise.all([
        refresh(),
        queryClient.invalidateQueries({
          queryKey: ["agency-service-plan", organizationId, userId, requestId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["client-publications", true, organizationId, userId, requestId],
        }),
      ]);
      await q.refetch();
    } catch (e) {
      setError(e);
      await q.refetch();
    } finally {
      setBusy(false);
    }
  }
  const state = q.data;
  return (
    <DetailPane>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold">Event delivery</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Verify arrangements, manage the event and publish the handover.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          disabled={q.isFetching || busy}
          onClick={() => q.refetch()}
        >
          Refresh delivery
        </Button>
      </div>
      {q.isPending && <p role="status">Checking delivery readiness…</p>}
      <ErrorNotice error={q.error || error} />
      {success && (
        <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
          {success}
        </p>
      )}
      {state && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-4">
            <div>
              <p className="text-sm text-muted-foreground">Current delivery stage</p>
              <p className="mt-1 font-semibold">{workflowLabel(state.status)}</p>
            </div>
            <Status value={state.status} />
          </div>
          {state.next ? (
            <>
              <div className="space-y-2">
                <h4 className="font-semibold">Readiness checklist</h4>
                {state.services.map((s) => (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-b py-2 text-sm"
                    key={s.service}
                  >
                    <span>{s.service}</span>
                    <Status value={s.status} />
                  </div>
                ))}
                {state.blockers.length ? (
                  <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <p className="flex items-center gap-2 font-semibold">
                      <AlertCircle size={16} /> Resolve before advancing
                    </p>
                    <ul className="mt-2 list-disc space-y-1 pl-5">
                      {state.blockers.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-emerald-800">
                    <CheckCircle2 size={16} /> Ready for the next delivery stage.
                  </p>
                )}
                <Button variant="outline" size="sm" onClick={() => select("arrangements")}>
                  Review arrangements <ArrowRight size={15} />
                </Button>
              </div>
              {state.paymentTracking && (
                <div className="rounded-lg border p-4 space-y-2">
                  <h4 className="font-semibold">Booking balance · separate from delivery</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <p className="text-muted-foreground">Approved quotation</p>
                      <strong>{formatMoney(state.quotePaise)}</strong>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Verified collections</p>
                      <strong>{formatMoney(state.verifiedPaise)}</strong>
                    </div>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {state.schedulePublished
                      ? "Only independently verified receipts count. Practice transactions do not count."
                      : "No installment schedule published."}{" "}
                    Delivery completion does not settle the balance.
                  </p>
                  <Button variant="outline" size="sm" onClick={() => select("installments")}>
                    Review installments
                  </Button>
                </div>
              )}
              {!action && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={!!state.blockers.length || q.isFetching || busy}
                    onClick={() => choose(state.next!)}
                  >
                    {labels[state.next]}
                  </Button>
                  {state.canCancel && (
                    <Button variant="outline" onClick={() => choose("cancel")}>
                      Cancel event
                    </Button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="rounded-lg border p-4">
              <p className="font-medium">This event is closed.</p>
              <p className="mt-1 text-sm text-muted-foreground">
                The delivery record is locked. Shared updates, messages and existing installment
                records remain available.
              </p>
              <Button className="mt-3" variant="outline" onClick={() => select("updates")}>
                View shared updates
              </Button>
            </div>
          )}
          {action && state.next && (
            <form onSubmit={submit} className="space-y-3 rounded-lg border p-4">
              <h4 className="font-semibold">{labels[action]}</h4>
              <Field
                label={
                  action === "cancel"
                    ? "Cancellation reason visible to customer"
                    : action === "complete"
                      ? "Handover note visible to customer"
                      : "Update visible to customer"
                }
              >
                <textarea
                  className={fieldClass}
                  required
                  minLength={10}
                  maxLength={1200}
                  rows={4}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Share the verified event update, without private contacts or internal costs."
                />
              </Field>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                  required
                  className="mt-1 accent-primary"
                />
                {action === "cancel"
                  ? "I confirm this cancellation. Existing financial records will be retained; no automatic refund will be issued."
                  : action === "complete"
                    ? "I confirm that the agreed services were delivered. Publish the handover report; this does not mark any balance paid."
                    : "I confirm this reflects the actual event status and verified arrangements."}
              </label>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={
                    busy ||
                    !ack ||
                    note.trim().length < 10 ||
                    (action !== "cancel" && !!state.blockers.length)
                  }
                >
                  {busy ? "Publishing…" : labels[action]}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => setAction(null)}
                >
                  Go back
                </Button>
              </div>
            </form>
          )}
        </>
      )}
    </DetailPane>
  );
}
