import { z } from "zod";

const id = z.string().trim().min(1).max(128);
const page = z.number().int().min(0).max(1000).default(0);
export const inboxSchema = z.object({ page, unreadOnly: z.boolean().default(false) });
export const threadSchema = z.object({ requestId: id, page });
export const messageSchema = z.object({ requestId: id, text: z.string().trim().min(1).max(2000) });
export const markReadSchema = z.object({ activityIds: z.array(id).min(1).max(25) });
export type InboxInput = z.infer<typeof inboxSchema>;
export type ThreadInput = z.infer<typeof threadSchema>;
export type MessageInput = z.infer<typeof messageSchema>;
export const clientCommunicationEnabled = (workflow: boolean, flag?: string) =>
  workflow && flag === "true";
export const ACTIVITY_LABELS: Record<string, string> = {
  MESSAGE: "New message",
  REQUEST_SUBMITTED: "Event request submitted",
  REQUEST_REVIEWED: "Request under review",
  REQUEST_DECLINED: "Request declined",
  PROPOSAL_SENT: "Proposal sent",
  PROPOSAL_APPROVED: "Proposal approved",
  REVISION_REQUESTED: "Changes requested",
  EVENT_CREATED: "Event workspace created",
  SERVICE_PLAN_READY: "Service plan initialized",
  SERVICE_UPDATED: "Service progress updated",
  REPORT_PUBLISHED: "New shared report or document",
};
export const activityLabel = (kind: string) => ACTIVITY_LABELS[kind] ?? "Event update";
export type CommunicationSide = "CUSTOMER" | "AGENCY";
export const otherSide = (side: CommunicationSide): CommunicationSide =>
  side === "CUSTOMER" ? "AGENCY" : "CUSTOMER";
