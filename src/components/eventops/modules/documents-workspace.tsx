import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  FileSpreadsheet,
  FolderOpen,
  HardDrive,
  ImageIcon,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  listDocuments,
  uploadDocument,
  downloadDocument,
  removeDocument,
} from "@/lib/documents.functions";
import {
  DOCUMENT_ACCEPT,
  DOCUMENT_CATEGORIES,
  DOCUMENT_TYPES,
  MAX_DOCUMENT_BYTES,
  documentMimeForName,
  documentTypeLabel,
  formatDocumentBytes,
  type DocumentMime,
} from "@/lib/documents.config";

const control =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const panel = "rounded-xl border border-border bg-card p-5 shadow-sm";
type Category = (typeof DOCUMENT_CATEGORIES)[number];

function readBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = String(reader.result).split(",")[1];
      if (base64) resolve(base64);
      else reject(new Error("Unable to read file."));
    };
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

export function DocumentsWorkspace({
  organizationId,
  userId,
  search = "",
}: {
  organizationId: string;
  userId: string;
  search?: string;
}) {
  const client = useQueryClient();
  const [queryText, setQueryText] = useState(search);
  const [filter, setFilter] = useState(search.trim().slice(0, 150));
  const [eventFilter, setEventFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [mimeFilter, setMimeFilter] = useState<DocumentMime | "all">("all");
  const [page, setPage] = useState(0);
  const [file, setFile] = useState<File>();
  const [category, setCategory] = useState<Category>("General");
  const [eventId, setEventId] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const operation = useRef(false);
  const fileInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    setQueryText(search);
  }, [search]);
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilter(queryText.trim().slice(0, 150));
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [queryText]);

  const query = useQuery({
    queryKey: [
      "tenant",
      organizationId,
      userId,
      "documents",
      filter,
      eventFilter,
      categoryFilter,
      mimeFilter,
      page,
    ],
    queryFn: () =>
      listDocuments({
        data: {
          workspaceId: organizationId,
          search: filter,
          event: eventFilter,
          category: categoryFilter,
          mime: mimeFilter,
          page,
        },
      }),
    // Retain the upload form and current tenant list while changing filters.
    // Never carry a placeholder across a different account or workspace.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === organizationId && previousQuery.queryKey[2] === userId
        ? previous
        : undefined,
    retry: false,
  });
  const data = query.data;
  useEffect(() => {
    if (data && !query.isPlaceholderData && page > 0 && page * data.pageSize >= data.total)
      setPage(Math.max(0, Math.ceil(data.total / data.pageSize) - 1));
  }, [data, page, query.isPlaceholderData]);
  const events = data?.events ?? [];
  const used = data?.used ?? 0;
  const quotaPercent = data ? Math.min(100, Math.round((100 * used) / data.limit)) : 0;
  const quotaFull = !!data && (used >= data.limit || data.count >= data.countLimit);
  function chooseFile(next?: File) {
    if (!next) {
      setFile(undefined);
      return;
    }
    if (!documentMimeForName(next.name) || next.size > MAX_DOCUMENT_BYTES || next.size === 0) {
      toast.error("Choose a non-empty PDF, image, XLSX or CSV file up to 2 MB.");
      if (fileInput.current) fileInput.current.value = "";
      setFile(undefined);
      return;
    }
    setFile(next);
  }
  async function action(key: string, fn: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(key);
    try {
      await fn();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to complete this action.");
    } finally {
      operation.current = false;
      setBusy(null);
    }
  }
  const refresh = () => client.invalidateQueries({ queryKey: ["tenant", organizationId] });
  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!file || !data?.canWrite || quotaFull) return;
    const mime = documentMimeForName(file.name);
    if (!mime || file.size === 0 || file.size > MAX_DOCUMENT_BYTES) return;
    if (file.size + data.used > data.limit) {
      toast.error("Not enough workspace storage.");
      return;
    }
    await action("upload", async () => {
      const base64 = await readBase64(file);
      await uploadDocument({
        data: {
          workspaceId: organizationId,
          fileName: file.name.slice(0, 160),
          mimeType: mime,
          base64,
          category,
          eventId: eventId || null,
        },
      });
      setFile(undefined);
      if (fileInput.current) fileInput.current.value = "";
      setPage(0);
      await refresh();
      toast.success("Document stored in your workspace.");
    });
  }
  async function download(id: string) {
    await action(id, async () => {
      const result = await downloadDocument({ data: { workspaceId: organizationId, id } });
      const bytes = Uint8Array.from(atob(result.base64), (char) => char.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = result.fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }
  async function remove(id: string, name: string) {
    if (!data?.canDelete || !window.confirm(`Permanently delete "${name}" from this workspace?`))
      return;
    await action(id, async () => {
      await removeDocument({ data: { workspaceId: organizationId, id } });
      await refresh();
      toast.success("Document deleted.");
    });
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Documents</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Keep contracts, budgets, reports and event files organized in your private workspace.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <ShieldCheck className="h-4 w-4 text-primary" /> Workspace access only
        </div>
      </header>
      {query.isPending ? (
        <div className={panel} role="status">
          Loading documents…
        </div>
      ) : query.isError ? (
        <div className={panel}>
          <p className="font-medium">Unable to load documents.</p>
          <Button variant="outline" className="mt-3" onClick={() => void query.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        data && (
          <>
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
              <section className={panel + " space-y-4"}>
                <div className="flex items-start gap-3">
                  <div className="rounded-lg bg-primary/10 p-2.5 text-primary">
                    <UploadCloud className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">Upload a document</h2>
                    <p className="text-xs text-muted-foreground">
                      PDF, JPEG, PNG, Excel (.xlsx) or UTF-8 CSV · up to 2 MB.
                    </p>
                  </div>
                </div>
                {data.canWrite ? (
                  <form onSubmit={upload} className="space-y-4">
                    <label className="block rounded-lg border border-dashed bg-secondary/30 px-4 py-4">
                      <span className="mb-2 block text-sm font-medium">Choose file</span>
                      <Input
                        ref={fileInput}
                        type="file"
                        accept={DOCUMENT_ACCEPT}
                        disabled={!!busy || quotaFull}
                        required
                        onChange={(e) => chooseFile(e.target.files?.[0])}
                        className="bg-card file:mr-3 file:cursor-pointer"
                      />
                      {file && (
                        <span className="mt-2 block break-all text-xs text-muted-foreground">
                          {file.name} · {formatDocumentBytes(file.size)}
                        </span>
                      )}
                    </label>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Category</span>
                        <select
                          className={control}
                          value={category}
                          disabled={!!busy}
                          onChange={(e) => setCategory(e.target.value as Category)}
                        >
                          {DOCUMENT_CATEGORIES.map((item) => (
                            <option key={item}>{item}</option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1.5 text-sm font-medium">
                        <span>Link to event</span>
                        <select
                          className={control}
                          value={eventId}
                          disabled={!!busy}
                          onChange={(e) => setEventId(e.target.value)}
                        >
                          <option value="">Workspace / no specific event</option>
                          {events.map((event) => (
                            <option key={event.id} value={event.id}>
                              {event.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-muted-foreground">
                        {quotaFull
                          ? "Storage limit reached. Delete unused files."
                          : "Demo storage — avoid confidential or sensitive files."}
                      </p>
                      <Button
                        type="submit"
                        disabled={!!busy || !file || quotaFull}
                        className="gap-2"
                      >
                        <UploadCloud className="h-4 w-4" />
                        {busy === "upload" ? "Uploading…" : "Upload document"}
                      </Button>
                    </div>
                  </form>
                ) : (
                  <p className="rounded-lg border bg-secondary/40 p-4 text-sm">
                    You have read-only access. Ask a workspace owner, admin or manager to upload
                    files.
                  </p>
                )}
              </section>
              <section className={panel + " flex flex-col justify-between gap-5"}>
                <div>
                  <div className="flex items-center gap-2">
                    <HardDrive className="h-5 w-5 text-primary" />
                    <h2 className="text-lg font-semibold">Workspace storage</h2>
                  </div>
                  <p className="mt-4 text-3xl font-semibold tracking-tight">
                    {formatDocumentBytes(used)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    of {formatDocumentBytes(data.limit)} allocated
                  </p>
                  <progress
                    className="mt-4 h-2.5 w-full accent-primary"
                    value={Math.min(used, data.limit)}
                    max={data.limit}
                    aria-label="Workspace storage used"
                  />
                  <p className="mt-2 flex justify-between text-xs text-muted-foreground">
                    <span>{quotaPercent}% used</span>
                    <span>{formatDocumentBytes(Math.max(0, data.limit - used))} remaining</span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border bg-secondary/30 p-3">
                    <p className="text-xs text-muted-foreground">File records</p>
                    <p className="mt-1 text-lg font-semibold">
                      {data.count} / {data.countLimit}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-secondary/30 p-3">
                    <p className="text-xs text-muted-foreground">Single file</p>
                    <p className="mt-1 text-lg font-semibold">2 MB</p>
                  </div>
                </div>
              </section>
            </div>
            <section className={panel + " space-y-4"}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Document library</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {query.isPlaceholderData
                      ? "Updating results…"
                      : `${data.total} matching ${data.total === 1 ? "document" : "documents"}`}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void query.refetch()}
                  disabled={query.isFetching}
                  className="gap-2"
                >
                  <RefreshCw className="h-4 w-4" />
                  Refresh
                </Button>
              </div>
              <div className="grid gap-2 md:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))]">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="h-10 pl-9"
                    aria-label="Search documents"
                    placeholder="Search by name, event, uploader…"
                    value={queryText}
                    maxLength={150}
                    onChange={(e) => setQueryText(e.target.value)}
                  />
                </div>
                <select
                  className={control}
                  aria-label="Filter by event"
                  value={eventFilter}
                  onChange={(e) => {
                    setEventFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">All events</option>
                  <option value="unassigned">Workspace only</option>
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.name}
                    </option>
                  ))}
                </select>
                <select
                  className={control}
                  aria-label="Filter by category"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(0);
                  }}
                >
                  <option value="all">All categories</option>
                  {DOCUMENT_CATEGORIES.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
                <select
                  className={control}
                  aria-label="Filter by file type"
                  value={mimeFilter}
                  onChange={(e) => {
                    setMimeFilter(e.target.value as DocumentMime | "all");
                    setPage(0);
                  }}
                >
                  <option value="all">All formats</option>
                  {Object.entries(DOCUMENT_TYPES).map(([mime, info]) => (
                    <option key={mime} value={mime}>
                      {info.label}
                    </option>
                  ))}
                </select>
              </div>
              {data.rows.length === 0 ? (
                <div className="rounded-xl border border-dashed px-4 py-12 text-center">
                  <FolderOpen className="mx-auto h-8 w-8 text-muted-foreground" />
                  <p className="mt-3 font-medium">
                    {data.count === 0 ? "No documents yet" : "No documents match your filters"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {data.count === 0
                      ? "Uploaded files will appear here."
                      : "Try a different search or filter."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[760px] text-left text-sm">
                    <thead className="bg-secondary/60 text-xs text-muted-foreground">
                      <tr>
                        {["Document", "Category", "Event", "Uploaded by", "Date", "Actions"].map(
                          (label) => (
                            <th key={label} scope="col" className="px-3 py-3 font-semibold">
                              {label}
                            </th>
                          ),
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {data.rows.map((row) => {
                        const type = documentTypeLabel(row.mimeType);
                        const Icon = row.mimeType.startsWith("image/")
                          ? ImageIcon
                          : type === "Excel" || type === "CSV"
                            ? FileSpreadsheet
                            : FileText;
                        return (
                          <tr key={row.id} className="border-t hover:bg-secondary/20">
                            <td className="max-w-[290px] px-3 py-3">
                              <div className="flex items-start gap-2.5">
                                <div className="rounded-lg bg-primary/10 p-2 text-primary">
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="min-w-0">
                                  <p className="break-words font-medium">{row.fileName}</p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    {type} · {formatDocumentBytes(row.sizeBytes)}
                                    {!row.available && " · File unavailable"}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Badge variant="secondary">{row.category || "General"}</Badge>
                            </td>
                            <td className="max-w-[160px] break-words px-3 py-3 text-muted-foreground">
                              {row.eventName ?? "Workspace"}
                            </td>
                            <td className="max-w-[140px] break-words px-3 py-3 text-muted-foreground">
                              {row.uploadedBy}
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                              {new Date(row.createdAt).toLocaleDateString("en-IN")}
                            </td>
                            <td className="px-3 py-3">
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  disabled={!!busy || !row.available || query.isPlaceholderData}
                                  onClick={() => void download(row.id)}
                                  className="gap-1.5"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download
                                </Button>
                                {data.canDelete && (
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    aria-label={`Delete ${row.fileName}`}
                                    title="Delete document"
                                    disabled={!!busy || query.isPlaceholderData}
                                    onClick={() => void remove(row.id, row.fileName)}
                                  >
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted-foreground">
                  {query.isPlaceholderData
                    ? "Updating…"
                    : data.total
                      ? `${page * data.pageSize + 1}–${page * data.pageSize + data.rows.length} of ${data.total}`
                      : "0 records"}
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0 || query.isFetching}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <span className="text-xs text-muted-foreground">Page {page + 1}</span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={(page + 1) * data.pageSize >= data.total || query.isFetching}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </section>
          </>
        )
      )}
    </div>
  );
}
