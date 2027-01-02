import { useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, MessageSquare, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  customerInbox,
  agencyInbox,
  customerThread,
  agencyThread,
  customerSendMessage,
  agencySendMessage,
  customerMarkRead,
  agencyMarkRead,
  customerReminders,
  agencyReminders,
} from "@/lib/client-communication.functions";
import { activityLabel, type CommunicationSide } from "@/lib/client-communication";
import { formatDate } from "@/lib/client-workflow";
import { ErrorNotice, Pagination, fieldClass, panelClass } from "./client-workflow-ui";

type Scope = { side: CommunicationSide; userId: string; organizationId?: string };
export const communicationKey = (scope: Scope) =>
  ["client-communication", scope.side, scope.userId, scope.organizationId ?? ""] as const;
const panel = "rounded-lg border border-border bg-card p-4 space-y-3";
const POLL = 30000;
function time(date: Date | string) {
  return formatDate(date) + " IST";
}
function preview(text: string) {
  return text.length > 160 ? text.slice(0, 160) + "…" : text;
}
function sender(side: CommunicationSide) {
  return side === "AGENCY" ? "Customer" : "Agency";
}
export function ClientInbox({ scope }: { scope: Scope }) {
  const [open, setOpen] = useState(false);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const qc = useQueryClient(),
    key = communicationKey(scope);
  const incoming = scope.side === "AGENCY" ? agencyInbox : customerInbox;
  const mark = scope.side === "AGENCY" ? agencyMarkRead : customerMarkRead;
  const query = useQuery({
    queryKey: [...key, "inbox", page, unreadOnly],
    queryFn: () => incoming({ data: { page, unreadOnly } }),
    retry: false,
    refetchInterval: POLL,
    refetchIntervalInBackground: false,
  });
  const reminders = useQuery({
    queryKey: [...key, "reminders"],
    queryFn: () => (scope.side === "AGENCY" ? agencyReminders() : customerReminders()),
    enabled: open,
    retry: false,
    staleTime: 60000,
  });
  const markIds = async (ids: string[]) => {
    if (!ids.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      await mark({ data: { activityIds: ids } });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={panelClass + " space-y-3"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Bell className="size-5 text-primary" aria-hidden="true" />
          <h2 className="text-lg font-semibold">Notifications</h2>
          {query.data && query.data.unread > 0 && (
            <span
              className="rounded-full bg-primary px-2 py-1 text-xs font-semibold text-primary-foreground"
              aria-label={query.data.unread + " unread notifications"}
            >
              {query.data.unread > 99 ? "99+" : query.data.unread}
            </span>
          )}
        </div>
        <Button variant="outline" size="sm" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
          {open ? "Close inbox" : "Open inbox"}
        </Button>
      </div>
      {query.isError && (
        <div className="space-y-2">
          <ErrorNotice error={query.error} />
          <Button variant="outline" size="sm" onClick={() => query.refetch()}>
            Retry inbox
          </Button>
        </div>
      )}
      {open && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={!unreadOnly ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setUnreadOnly(false);
                setPage(0);
              }}
            >
              All
            </Button>
            <Button
              variant={unreadOnly ? "default" : "outline"}
              size="sm"
              onClick={() => {
                setUnreadOnly(true);
                setPage(0);
              }}
            >
              Unread
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                void query.refetch();
                void reminders.refetch();
              }}
              disabled={query.isFetching}
            >
              Refresh inbox
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={busy || !query.data?.items.some((i) => i.unread)}
              onClick={() =>
                void markIds(query.data?.items.filter((i) => i.unread).map((i) => i.id) ?? [])
              }
            >
              Mark shown as read
            </Button>
          </div>
          <ErrorNotice error={error} />
          {query.isPending && (
            <p role="status" className="text-sm">
              Loading inbox…
            </p>
          )}
          {query.data && (
            <>
              {!query.data.items.length && (
                <p className="text-sm text-muted-foreground">
                  No {unreadOnly ? "unread " : ""}notifications on this page.
                </p>
              )}
              <div className="divide-y divide-border rounded-md border border-border">
                {query.data.items.map((item) => (
                  <article
                    key={item.id}
                    className={"p-3 space-y-1.5 " + (item.unread ? "bg-muted/60" : "")}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      {item.unread && (
                        <span className="size-2 rounded-full bg-primary" aria-label="Unread" />
                      )}
                      <h3 className="text-sm font-semibold">{activityLabel(item.kind)}</h3>
                      <span className="ml-auto text-xs text-muted-foreground">
                        {time(item.createdAt)}
                      </span>
                    </div>
                    <p className="break-words text-sm font-medium">
                      {item.request.title}
                      {scope.side === "CUSTOMER" ? " · " + item.request.organization.name : ""}
                    </p>
                    {item.detail && (
                      <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">
                        {preview(item.detail)}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelected(item.requestId);
                          if (item.unread) void markIds([item.id]);
                        }}
                      >
                        Open conversation
                      </Button>
                      {item.unread && (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busy}
                          onClick={() => void markIds([item.id])}
                        >
                          Mark read
                        </Button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
              <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />
            </>
          )}
          <div className="border-t border-border pt-3 space-y-2">
            <h3 className="font-semibold">Upcoming · next 7 days</h3>
            <ErrorNotice error={reminders.error} />
            {reminders.isPending && (
              <p className="text-sm" role="status">
                Checking deadlines…
              </p>
            )}
            {reminders.data && !reminders.data.length && (
              <p className="text-sm text-muted-foreground">
                No upcoming event, quotation or service deadlines.
              </p>
            )}
            {reminders.data?.map((r, i) => (
              <div
                className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm"
                key={r.requestId + ":" + r.label + ":" + i}
              >
                <div className="min-w-0">
                  <p className="break-words font-medium">{r.title}</p>
                  <p className="text-muted-foreground">
                    {r.label} ·{" "}
                    {r.dateOnly ? new Date(r.date).toISOString().slice(0, 10) : time(r.date)}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => setSelected(r.requestId)}>
                  Open conversation
                </Button>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">
              Reminders update when you open this inbox. No external message is sent.
            </p>
          </div>
          {selected && (
            <div className="space-y-2">
              <Button variant="ghost" size="sm" onClick={() => setSelected("")}>
                Close conversation
              </Button>
              <ClientConversation key={selected} scope={scope} requestId={selected} expanded />
            </div>
          )}
        </>
      )}
    </section>
  );
}
export function ClientConversation({
  scope,
  requestId,
  expanded = false,
}: {
  scope: Scope;
  requestId: string;
  expanded?: boolean;
}) {
  const [open, setOpen] = useState(expanded);
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const qc = useQueryClient(),
    key = communicationKey(scope);
  const list = scope.side === "AGENCY" ? agencyThread : customerThread;
  const send = scope.side === "AGENCY" ? agencySendMessage : customerSendMessage;
  const mark = scope.side === "AGENCY" ? agencyMarkRead : customerMarkRead;
  const query = useQuery({
    queryKey: [...key, "thread", requestId, page],
    queryFn: () => list({ data: { requestId, page } }),
    enabled: open,
    retry: false,
    refetchInterval: open ? POLL : false,
    refetchIntervalInBackground: false,
  });
  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || !draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await send({ data: { requestId, text: draft.trim() } });
      setDraft("");
      setPage(0);
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  async function readShown() {
    const ids = query.data?.items.filter((i) => i.unread).map((i) => i.id) ?? [];
    if (!ids.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      await mark({ data: { activityIds: ids } });
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-primary" aria-hidden="true" />
          <h4 className="font-semibold">Event conversation</h4>
        </div>
        {!expanded && (
          <Button
            variant="outline"
            size="sm"
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? "Hide conversation" : "View conversation"}
          </Button>
        )}
      </div>
      {open && (
        <>
          {query.isPending && (
            <p role="status" className="text-sm">
              Loading conversation…
            </p>
          )}
          <ErrorNotice error={query.error ?? error} />
          {query.data && (
            <>
              <p className="text-sm font-medium break-words">
                {query.data.title} · {query.data.agency}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={query.isFetching}
                  onClick={() => query.refetch()}
                >
                  Refresh messages
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || !query.data.items.some((i) => i.unread)}
                  onClick={() => void readShown()}
                >
                  Mark messages read
                </Button>
              </div>
              {page > 0 && (
                <p className="text-xs text-muted-foreground">Viewing earlier activity.</p>
              )}
              {query.data.hasNext && (
                <Button size="sm" variant="ghost" onClick={() => setPage((p) => p + 1)}>
                  Older activity
                </Button>
              )}
              <div
                className="space-y-3 max-h-[28rem] overflow-y-auto rounded-md bg-background/70 p-2"
                aria-label="Conversation messages"
              >
                {!query.data.items.length && (
                  <p className="p-3 text-sm text-muted-foreground">
                    No messages yet. Start the conversation below.
                  </p>
                )}
                {query.data.items.map((item) =>
                  item.kind === "MESSAGE" ? (
                    <div
                      key={item.id}
                      className={"flex " + (item.incoming ? "justify-start" : "justify-end")}
                    >
                      <article
                        className={
                          "max-w-[90%] rounded-lg border border-border p-3 space-y-1 " +
                          (item.incoming ? "bg-card" : "bg-muted")
                        }
                      >
                        <p className="text-xs font-semibold">
                          {item.incoming ? sender(scope.side) : "You / your side"}
                          {item.unread ? " · Unread" : ""}
                        </p>
                        <p className="text-sm whitespace-pre-wrap break-words">{item.detail}</p>
                        <p className="text-xs text-muted-foreground">{time(item.createdAt)}</p>
                      </article>
                    </div>
                  ) : (
                    <div
                      key={item.id}
                      className="text-center text-xs text-muted-foreground rounded-md bg-muted/50 px-2 py-2 break-words"
                    >
                      {activityLabel(item.kind)}
                      {item.detail ? " · " + item.detail : ""} · {time(item.createdAt)}
                      {item.unread ? " · Unread" : ""}
                    </div>
                  ),
                )}
              </div>
              {page > 0 && (
                <Button variant="ghost" size="sm" onClick={() => setPage((p) => p - 1)}>
                  Newer activity
                </Button>
              )}
              {query.data.canSend ? (
                <form className="space-y-2" onSubmit={save}>
                  <label className="block text-sm font-medium">
                    Message
                    <textarea
                      className={fieldClass + " mt-1"}
                      rows={3}
                      maxLength={2000}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      placeholder="Write an event update or question…"
                      required
                    />
                  </label>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-muted-foreground">{draft.length}/2000</span>
                    <Button type="submit" size="sm" disabled={busy || !draft.trim()}>
                      <Send className="size-4" aria-hidden="true" />
                      {busy ? "Sending…" : "Send message"}
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Private to the customer and authorized agency team. Do not share passwords,
                    payment credentials or internal vendor costs.
                  </p>
                </form>
              ) : (
                <p className="text-sm text-muted-foreground">
                  This request is closed for new messages.
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
