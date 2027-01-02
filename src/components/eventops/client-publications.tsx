import { formatDate } from "@/lib/client-workflow";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { ErrorNotice, fieldClass } from "./client-workflow-ui";
import {
  agencyPublications,
  customerPublications,
  publishClientReport,
  withdrawClientPublication,
  downloadClientPublication,
} from "@/lib/client-publications.functions";

type Props = {
  requestId: string;
  userId: string;
  organizationId?: string;
  agency?: boolean;
  expanded?: boolean;
};
export function ClientPublications({
  requestId,
  userId,
  organizationId,
  agency = false,
  expanded = false,
}: Props) {
  const [open, setOpen] = useState(expanded),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null);
  const [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [documentId, setDocumentId] = useState(""),
    [confirmed, setConfirmed] = useState(false);
  const qc = useQueryClient(),
    key = ["client-publications", agency, organizationId ?? "", userId, requestId];
  const q = useQuery({
    queryKey: key,
    queryFn: () => (agency ? agencyPublications : customerPublications)({ data: { requestId } }),
    enabled: open,
    retry: false,
    refetchOnMount: "always",
  });
  async function run(fn: () => Promise<unknown>) {
    if (busy) return;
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
  async function download(publicationId: string) {
    await run(async () => {
      const r = await downloadClientPublication({ data: { requestId, publicationId } });
      const bytes = Uint8Array.from(atob(r.base64), (c) => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = r.fileName;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  function downloadText(item: {
    id: string;
    title: string;
    body: string | null;
    createdAt: string | Date;
  }) {
    const text = item.title + "\n" + formatDate(item.createdAt) + " IST\n\n" + (item.body ?? "");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "UTSAV-report-" + item.id + ".txt";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="rounded-lg border bg-card p-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-3">
        <h3 className="font-semibold">
          {agency ? "Publish customer reports & documents" : "Shared reports & documents"}
        </h3>
        <Button variant="outline" size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "Hide" : "View shared items"}
        </Button>
      </div>
      {open && (
        <>
          <ErrorNotice error={q.error ?? error} />
          {q.isPending && <p role="status">Loading shared items…</p>}
          <Button size="sm" variant="outline" onClick={() => q.refetch()}>
            Refresh shared items
          </Button>
          {!q.data?.items.length && !q.isPending && !q.isError && (
            <p className="text-sm text-muted-foreground">No reports or files have been shared.</p>
          )}
          {q.data?.items.map((item) => (
            <article key={item.id} className="rounded-lg border p-3 space-y-2">
              <h4 className="font-semibold break-words">{item.title}</h4>
              <p className="text-xs text-muted-foreground">{formatDate(item.createdAt)} IST</p>
              {item.body && <p className="text-sm whitespace-pre-wrap break-words">{item.body}</p>}
              {item.document && <p className="text-sm break-all">{item.document.fileName}</p>}
              {item.body && (
                <Button variant="outline" size="sm" onClick={() => downloadText(item)}>
                  Save report
                </Button>
              )}
              {agency ? (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm("Withdraw this shared item? Previous downloads cannot be recalled.")
                    )
                      void run(() =>
                        withdrawClientPublication({ data: { requestId, publicationId: item.id } }),
                      );
                  }}
                >
                  Withdraw publication
                </Button>
              ) : (
                item.document && (
                  <Button size="sm" disabled={busy} onClick={() => download(item.id)}>
                    Download shared file
                  </Button>
                )
              )}
            </article>
          ))}
          {agency && q.data && (
            <form
              className="space-y-3 border-t pt-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!confirmed) return;
                void run(async () => {
                  await publishClientReport({ data: { requestId, title, body, documentId } });
                  setTitle("");
                  setBody("");
                  setDocumentId("");
                  setConfirmed(false);
                });
              }}
            >
              <p className="text-sm text-muted-foreground">
                Only this text and the selected event file are shared. Internal reports, vendor
                costs and workspace documents stay private.
              </p>
              <label className="block text-sm">
                Report title
                <input
                  className={fieldClass}
                  required
                  minLength={2}
                  maxLength={150}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setConfirmed(false);
                  }}
                />
              </label>
              <label className="block text-sm">
                Customer-facing report
                <textarea
                  rows={4}
                  maxLength={4000}
                  className={fieldClass}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    setConfirmed(false);
                  }}
                />
              </label>
              <label className="block text-sm">
                Attach an event document (optional)
                <select
                  className={fieldClass}
                  value={documentId}
                  onChange={(e) => {
                    setDocumentId(e.target.value);
                    setConfirmed(false);
                  }}
                >
                  <option value="">No file</option>
                  {q.data.documents.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.fileName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />{" "}
                I reviewed this content and confirm it is safe to share with this customer.
              </label>
              <Button
                type="submit"
                disabled={busy || !confirmed || !title.trim() || (!body.trim() && !documentId)}
              >
                Publish to customer
              </Button>
            </form>
          )}
        </>
      )}
    </section>
  );
}
