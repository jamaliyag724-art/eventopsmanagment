// Presentation only: permissions and state transitions remain enforced server-side.
export const requestStages = [
  "ALL",
  "SUBMITTED",
  "IN_REVIEW",
  "PROPOSAL_SENT",
  "REVISION_REQUESTED",
  "APPROVED",
  "CONVERTED",
  "DECLINED",
] as const;
export type RequestStage = (typeof requestStages)[number];
export const requestStageLabel: Record<RequestStage, string> = {
  ALL: "All requests",
  SUBMITTED: "New request",
  IN_REVIEW: "Under review",
  PROPOSAL_SENT: "Awaiting quotation decision",
  REVISION_REQUESTED: "Changes requested",
  APPROVED: "Quotation accepted",
  CONVERTED: "Event created",
  DECLINED: "Declined",
};
export type JourneyRequest = { status: string; event?: { status: string } | null };
export function journey(r: JourneyRequest, staff = false) {
  const status = r.status;
  if (status === "DECLINED")
    return {
      label: "Request declined",
      step: -1,
      next: "This request is closed. See the reason in the event brief.",
      closed: true,
    };
  if (r.event?.status === "CANCELLED")
    return {
      label: "Event cancelled",
      step: -1,
      next: "This event is cancelled. Review the existing records or contact Utsav.",
      closed: true,
    };
  if (r.event?.status === "COMPLETED")
    return {
      label: "Event completed",
      step: 7,
      next: "View your handover report in Shared updates and contact UTSAV with any follow-up questions.",
      closed: true,
    };
  if (status === "CONVERTED")
    return {
      label:
        r.event?.status === "CONFIRMED"
          ? "Event confirmed"
          : r.event?.status === "IN_PROGRESS"
            ? "Event in progress"
            : "Arrangements underway",
      step: r.event?.status === "CONFIRMED" ? 5 : r.event?.status === "IN_PROGRESS" ? 6 : 4,
      next: staff
        ? "Use Event delivery to review readiness, advance the event and publish customer-facing updates."
        : "Utsav is coordinating your arrangements. Follow service updates and your installment schedule.",
      closed: false,
    };
  if (status === "APPROVED")
    return {
      label: "Quotation accepted",
      step: 3,
      next: staff
        ? "Create the event from the accepted quotation."
        : "Utsav will create your event and confirm arrangements. Your quotation acceptance is not a booking confirmation.",
      closed: false,
    };
  if (status === "PROPOSAL_SENT")
    return {
      label: "Quotation ready",
      step: 2,
      next: staff
        ? "Waiting for the customer's decision. Send a revision only if needed."
        : "Review the itemised quotation, then accept it or request changes.",
      closed: false,
    };
  if (status === "REVISION_REQUESTED")
    return {
      label: "Quotation changes requested",
      step: 1,
      next: staff
        ? "Review the customer's requested changes and send a revised quotation."
        : "Utsav is preparing a revised quotation.",
      closed: false,
    };
  if (status === "IN_REVIEW")
    return {
      label: "Requirements under review",
      step: 1,
      next: staff
        ? "Prepare an itemised quotation based on this brief."
        : "Utsav is reviewing your requirements and will share a quotation.",
      closed: false,
    };
  return {
    label: "Request received",
    step: 0,
    next: staff
      ? "Start reviewing the customer's event requirements."
      : "Your brief has been submitted. Utsav will review it before preparing a quotation.",
    closed: false,
  };
}
