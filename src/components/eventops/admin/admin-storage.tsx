import { useQuery } from "@tanstack/react-query";
import { FileText, HardDrive, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDocumentBytes } from "@/lib/documents.config";
import { getPlatformDocumentUsage } from "@/lib/documents.functions";
import { AdminRecords } from "./admin-records";

export function AdminStorage({ userId, search }: { userId: string; search: string }) {
  const query = useQuery({
    queryKey: ["platform", userId, "document-storage"],
    queryFn: () => getPlatformDocumentUsage(),
    retry: false,
  });
  const data = query.data;
  return (
    <div className="space-y-4">
      <section className="space-y-5 rounded-xl border bg-card p-5 shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Document storage</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Recorded document sizes across workspaces. Not the total database size.
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
            className="gap-2"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
        </header>
        {query.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">
            Loading storage usage…
          </p>
        ) : query.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Unable to load storage usage. Retry above.
          </p>
        ) : (
          data && (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border bg-secondary/30 p-4">
                  <HardDrive className="h-5 w-5 text-primary" />
                  <p className="mt-2 text-xs text-muted-foreground">Document allocation</p>
                  <p className="mt-1 text-xl font-semibold">
                    {formatDocumentBytes(data.used)} / {formatDocumentBytes(data.limit)}
                  </p>
                  <progress
                    className="mt-3 h-2 w-full accent-primary"
                    value={Math.min(data.used, data.limit)}
                    max={data.limit}
                    aria-label="Platform storage usage"
                  />
                </div>
                <div className="rounded-lg border bg-secondary/30 p-4">
                  <FileText className="h-5 w-5 text-primary" />
                  <p className="mt-2 text-xs text-muted-foreground">File records</p>
                  <p className="mt-1 text-2xl font-semibold">
                    {data.count} / {data.countLimit}
                  </p>
                </div>
                <div className="rounded-lg border bg-secondary/30 p-4">
                  <FileText className="h-5 w-5 text-primary" />
                  <p className="mt-2 text-xs text-muted-foreground">Metadata without file</p>
                  <p className="mt-1 text-2xl font-semibold">{data.unavailable}</p>
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="font-medium">Top workspaces by recorded storage (up to 20)</h3>
                {data.workspaces.length === 0 ? (
                  <p className="py-3 text-sm text-muted-foreground">
                    No documents have been stored.
                  </p>
                ) : (
                  data.workspaces.map((workspace) => (
                    <div
                      key={workspace.id}
                      className="grid items-center gap-2 rounded-lg border p-3 sm:grid-cols-[minmax(0,1fr)_minmax(100px,1fr)_auto]"
                    >
                      <div className="min-w-0">
                        <p className="break-words text-sm font-medium">{workspace.name}</p>
                        <p className="text-xs text-muted-foreground">{workspace.count} files</p>
                      </div>
                      <progress
                        className="h-2 w-full accent-primary"
                        value={Math.min(workspace.used, data.workspaceLimit)}
                        max={data.workspaceLimit}
                        aria-label={`Storage used by ${workspace.name}`}
                      />
                      <p className="text-xs text-muted-foreground">
                        {formatDocumentBytes(workspace.used)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </>
          )
        )}
        <p className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="h-4 w-4 shrink-0 text-primary" />
          Platform administrators can monitor metadata, but cannot download files belonging to
          another workspace through this panel.
        </p>
      </section>
      <AdminRecords search={search} userId={userId} initialResource="documents" />
    </div>
  );
}
