import "server-only";
import type { PriceLine } from "@/lib/configure";
import type { Configuration } from "@/lib/options";
import { db } from "@/lib/supabase/admin";
import type { OrderStatus } from "./status";

export type Order = {
  id: string;
  public_ref: string;
  status: OrderStatus;
  held_from: OrderStatus | null;
  version: number;
  contact_name: string;
  contact_email: string;
  contact_phone: string;
  fulfilment: "delivery" | "pickup";
  address: { line1: string; line2?: string; city: string; district: string; postcode?: string } | null;
  event_date: string;
  required_date: string;
  customer_note: string | null;
  estimate_subtotal_minor: number;
  estimate_delivery_minor: number;
  estimate_total_minor: number;
  estimate_advance_minor: number;
  current_quote_id: string | null;
  created_at: string;
  updated_at: string;
};

export type OrderItem = {
  id: string;
  position: number;
  product_code: string;
  product_slug: string;
  product_name: string;
  quantity: number;
  config: Configuration;
  price_lines: PriceLine[];
  unit_price_minor: number;
  line_total_minor: number;
  advance_percent: number;
};

export type Quote = {
  id: string;
  version: number;
  status: "issued" | "accepted" | "superseded";
  lines: PriceLine[];
  subtotal_minor: number;
  delivery_minor: number;
  rush_minor: number;
  discount_minor: number;
  total_minor: number;
  advance_minor: number;
  proposed_date: string;
  revision_allowance: number;
  valid_until: string;
  note: string | null;
  accepted_at: string | null;
  created_at: string;
};

export type Payment = {
  id: string;
  kind: "advance" | "balance";
  method: "bank_transfer" | "payhere";
  amount_minor: number;
  status: "pending" | "submitted" | "verified" | "rejected" | "failed" | "cancelled";
  provider_ref: string | null;
  receipt_path: string | null;
  receipt_uploaded_at: string | null;
  verified_amount_minor: number | null;
  bank_reference: string | null;
  paid_at: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  created_at: string;
};

export type Proof = {
  id: string;
  order_item_id: string;
  version: number;
  file_path: string;
  file_mime: string;
  spec: ProofSpec;
  spec_hash: string;
  note: string | null;
  status: "current" | "superseded" | "approved" | "changes_requested";
  created_at: string;
};

export type ProofSpec = { names: string; date: string; wording: string[]; summary: string };

export type ProofDecision = {
  id: string;
  proof_id: string;
  version: number;
  decision: "approved" | "changes_requested";
  comment: string | null;
  actor: string;
  created_at: string;
};

export type OrderEvent = {
  id: string;
  kind: string;
  from_status: string | null;
  to_status: string | null;
  message: string | null;
  internal: boolean;
  actor: string;
  created_at: string;
};

export type Shipment = {
  id: string;
  mode: "courier" | "pickup" | "hand_delivery";
  courier: string | null;
  tracking_ref: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
};

export type OrderBundle = {
  order: Order;
  items: OrderItem[];
  quote: Quote | null;
  payments: Payment[];
  proofs: Proof[];
  decisions: ProofDecision[];
  events: OrderEvent[];
  shipments: Shipment[];
  money: { total: number; advance: number; credited: number; outstanding: number } | null;
};

/** Loads everything about one order. `forCustomer` drops internal notes. */
export async function loadOrder(id: string, { forCustomer }: { forCustomer: boolean }): Promise<OrderBundle | null> {
  const client = db();
  const { data: order } = await client.from("orders").select("*").eq("id", id).maybeSingle();
  if (!order) return null;
  const o = order as Order;

  let eventsQuery = client.from("order_events").select("*").eq("order_id", id).order("created_at");
  if (forCustomer) eventsQuery = eventsQuery.eq("internal", false);

  const [items, quote, payments, proofs, decisions, events, money, shipments] = await Promise.all([
    client.from("order_items").select("*").eq("order_id", id).order("position"),
    o.current_quote_id
      ? client.from("quotes").select("*").eq("id", o.current_quote_id).maybeSingle()
      : Promise.resolve({ data: null }),
    client.from("payments").select("*").eq("order_id", id).order("created_at"),
    client.from("proofs").select("*").eq("order_id", id).order("version"),
    client.from("proof_decisions").select("*").eq("order_id", id).order("created_at"),
    eventsQuery,
    client.rpc("order_money" as never, { p_order: id } as never),
    client.from("shipments").select("*").eq("order_id", id).order("created_at"),
  ]);

  const m = ((money.data as unknown[] | null) ?? [])[0] as
    | { total_minor: number; advance_minor: number; credited_minor: number; outstanding_minor: number }
    | undefined;

  return {
    order: o,
    items: (items.data ?? []) as OrderItem[],
    quote: (quote.data ?? null) as Quote | null,
    payments: (payments.data ?? []) as Payment[],
    proofs: (proofs.data ?? []) as Proof[],
    decisions: (decisions.data ?? []) as ProofDecision[],
    events: (events.data ?? []) as OrderEvent[],
    shipments: (shipments.data ?? []) as Shipment[],
    money: m
      ? { total: m.total_minor, advance: m.advance_minor, credited: m.credited_minor, outstanding: m.outstanding_minor }
      : null,
  };
}

export async function orderIdByRef(ref: string): Promise<string | null> {
  const { data } = await db().from("orders").select("id").eq("public_ref", ref).maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

/** Latest proof for each item. */
export function latestProofs(proofs: Proof[]) {
  const latest = new Map<string, Proof>();
  for (const p of proofs) {
    const cur = latest.get(p.order_item_id);
    if (!cur || p.version > cur.version) latest.set(p.order_item_id, p);
  }
  return latest;
}

/** Signed URL for a private file, valid for ten minutes. */
export async function signedUrl(bucket: "receipts" | "proofs", path: string) {
  const { data } = await db().storage.from(bucket).createSignedUrl(path, 600);
  return data?.signedUrl ?? null;
}

/** Amount due now (advance or balance), if any. */
export function amountDue(b: OrderBundle): { kind: "advance" | "balance"; amount: number } | null {
  if (!b.money) return null;
  if (b.order.status === "awaiting_advance") {
    const amount = b.money.advance - b.money.credited;
    return amount > 0 ? { kind: "advance", amount } : null;
  }
  if (b.order.status === "awaiting_balance" && b.money.outstanding > 0) {
    return { kind: "balance", amount: b.money.outstanding };
  }
  return null;
}
