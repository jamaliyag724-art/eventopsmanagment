import { createServerFn } from "@tanstack/react-start";
import { listDocumentsInput, uploadDocumentInput, documentActionInput } from "./documents.config";
import {
  readWorkspaceDocuments,
  storeWorkspaceDocument,
  readWorkspaceDocument,
  deleteWorkspaceDocument,
  readPlatformDocumentUsage,
} from "./documents.server";

export const listDocuments = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => listDocumentsInput.parse(input))
  .handler(({ data }) => readWorkspaceDocuments(data));
export const uploadDocument = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => uploadDocumentInput.parse(input))
  .handler(({ data }) => storeWorkspaceDocument(data));
export const downloadDocument = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => documentActionInput.parse(input))
  .handler(({ data }) => readWorkspaceDocument(data));
export const removeDocument = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => documentActionInput.parse(input))
  .handler(({ data }) => deleteWorkspaceDocument(data));
export const getPlatformDocumentUsage = createServerFn({ method: "GET" }).handler(() =>
  readPlatformDocumentUsage(),
);
