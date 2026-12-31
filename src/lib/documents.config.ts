import { z } from "zod";

export const MiB = 1024 * 1024;
// Base64 expands binary data: 2 MiB is approximately 2.67 MiB before JSON overhead.
export const MAX_DOCUMENT_BYTES = 2 * MiB;
export const WORKSPACE_DOCUMENT_BYTES = 20 * MiB;
export const PLATFORM_DOCUMENT_BYTES = 100 * MiB;
export const WORKSPACE_DOCUMENT_COUNT = 200;
export const PLATFORM_DOCUMENT_COUNT = 2000;
export const DOCUMENT_PAGE_SIZE = 20;
export const DOCUMENT_EVENT_LIMIT = 200;

export const DOCUMENT_TYPES = {
  "application/pdf": { label: "PDF", extension: ".pdf" },
  "image/png": { label: "PNG", extension: ".png" },
  "image/jpeg": { label: "JPEG", extension: ".jpg" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    label: "Excel",
    extension: ".xlsx",
  },
  "text/csv": { label: "CSV", extension: ".csv" },
} as const;
export type DocumentMime = keyof typeof DOCUMENT_TYPES;
export const DOCUMENT_ACCEPT = ".pdf,.png,.jpg,.jpeg,.xlsx,.csv";

export const DOCUMENT_CATEGORIES = [
  "General",
  "Contracts",
  "Finance",
  "Production",
  "Venue",
  "Vendor",
  "Marketing",
  "Reports",
  "Other",
] as const;

const id = z.string().trim().min(1).max(160);
const mimeSchema = z.enum(Object.keys(DOCUMENT_TYPES) as [DocumentMime, ...DocumentMime[]]);
export const documentScopeSchema = z.object({ workspaceId: id }).strict();
export const listDocumentsInput = documentScopeSchema
  .extend({
    search: z.string().trim().max(150),
    event: z.string().min(1).max(160),
    category: z.string().min(1).max(80),
    mime: z.union([z.literal("all"), mimeSchema]),
    page: z.number().int().min(0).max(10000),
  })
  .strict();
export const uploadDocumentInput = documentScopeSchema
  .extend({
    fileName: z.string().trim().min(1).max(160),
    mimeType: mimeSchema,
    base64: z
      .string()
      .min(4)
      .max(Math.ceil(MAX_DOCUMENT_BYTES / 3) * 4)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/),
    category: z.enum(DOCUMENT_CATEGORIES),
    eventId: id.nullable(),
  })
  .strict();
export const documentActionInput = documentScopeSchema.extend({ id }).strict();
export type DocumentListInput = z.infer<typeof listDocumentsInput>;
export type DocumentUploadInput = z.infer<typeof uploadDocumentInput>;
export type DocumentActionInput = z.infer<typeof documentActionInput>;

export function documentMimeForName(name: string): DocumentMime | null {
  const ext = name.toLowerCase().match(/\.[^.]+$/)?.[0];
  if (ext === ".jpeg") return "image/jpeg";
  return (
    (Object.keys(DOCUMENT_TYPES) as DocumentMime[]).find(
      (mime) => DOCUMENT_TYPES[mime].extension === ext,
    ) ?? null
  );
}

export function documentTypeLabel(mime: string): string {
  return DOCUMENT_TYPES[mime as DocumentMime]?.label ?? "File";
}

export function formatDocumentBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < MiB) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / MiB).toFixed(2)} MB`;
}
