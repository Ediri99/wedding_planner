/**
 * Order statuses (internal) and the simplified stages customers see
 * (spec section 12). The database enforces the transitions; this file only
 * describes them for display.
 */
export const statuses = [
  "awaiting_review",
  "quoted",
  "awaiting_advance",
  "design_preparation",
  "awaiting_approval",
  "revision_requested",
  "approved",
  "in_production",
  "quality_check",
  "awaiting_balance",
  "ready_for_dispatch",
  "dispatched",
  "pickup_ready",
  "delivered",
  "completed",
  "on_hold",
  "cancelled",
] as const;
export type OrderStatus = (typeof statuses)[number];

export const statusLabel: Record<OrderStatus, string> = {
  awaiting_review: "Request received",
  quoted: "Quotation ready",
  awaiting_advance: "Awaiting advance",
  design_preparation: "Preparing your proof",
  awaiting_approval: "Proof ready for approval",
  revision_requested: "Revising your proof",
  approved: "Design approved",
  in_production: "In production",
  quality_check: "Quality inspection",
  awaiting_balance: "Awaiting balance",
  ready_for_dispatch: "Ready to dispatch",
  dispatched: "Dispatched",
  pickup_ready: "Ready for pickup",
  delivered: "Delivered",
  completed: "Completed",
  on_hold: "On hold",
  cancelled: "Cancelled",
};

export const stages = [
  { title: "Request received", statuses: ["awaiting_review", "quoted"] },
  { title: "Advance", statuses: ["awaiting_advance"] },
  { title: "Design proof", statuses: ["design_preparation", "awaiting_approval", "revision_requested"] },
  { title: "Production", statuses: ["approved", "in_production", "quality_check"] },
  { title: "Balance", statuses: ["awaiting_balance", "ready_for_dispatch"] },
  { title: "On its way", statuses: ["dispatched", "pickup_ready", "delivered"] },
  { title: "Completed", statuses: ["completed"] },
] as const satisfies readonly { title: string; statuses: readonly OrderStatus[] }[];

export function stageIndex(status: OrderStatus, heldFrom?: string | null): number {
  const s = (status === "on_hold" && heldFrom ? heldFrom : status) as OrderStatus;
  return stages.findIndex((st) => (st.statuses as readonly string[]).includes(s));
}

/** Manual moves staff can make from each status (mirrors allowed_transition in SQL). */
export function nextMoves(status: OrderStatus, fulfilment: "delivery" | "pickup"): OrderStatus[] {
  const map: Partial<Record<OrderStatus, OrderStatus[]>> = {
    approved: ["in_production"],
    in_production: ["quality_check"],
    quality_check: ["awaiting_balance", "in_production"],
    ready_for_dispatch: [fulfilment === "delivery" ? "dispatched" : "pickup_ready"],
    dispatched: ["delivered"],
    pickup_ready: ["delivered"],
    delivered: ["completed"],
  };
  return map[status] ?? [];
}

export const moveLabel: Partial<Record<OrderStatus, string>> = {
  in_production: "Start production",
  quality_check: "Send to quality inspection",
  awaiting_balance: "QC passed: request balance",
  dispatched: "Mark dispatched",
  pickup_ready: "Mark ready for pickup",
  delivered: "Mark delivered",
  completed: "Mark completed",
};
