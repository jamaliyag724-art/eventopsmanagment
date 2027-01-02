import { z } from "zod";
const id = z.string().trim().min(1).max(128);
export const publicationRequestSchema = z.object({ requestId: id }).strict();
export const publicationActionSchema = publicationRequestSchema
  .extend({ publicationId: id })
  .strict();
export const publicationSchema = publicationRequestSchema
  .extend({
    title: z.string().trim().min(2).max(150),
    body: z.string().trim().max(4000).default(""),
    documentId: z.union([id, z.literal("")]).default(""),
  })
  .strict()
  .refine((x) => !!x.body || !!x.documentId, {
    message: "Provide report text or select an event document.",
  });
export type PublicationInput = z.infer<typeof publicationSchema>;
