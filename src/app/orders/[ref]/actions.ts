"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { getSettings } from "@/lib/catalogue-data";
import { authorisedOrderId, customerActor } from "@/lib/orders/access";
import { loadOrder } from "@/lib/orders/data";
import { notify, orderUrl } from "@/lib/notify";
import { amountString, checkoutHash, payhereConfig } from "@/lib/payments/payhere";
import { site } from "@/lib/site";
import { AppError, db, rpc } from "@/lib/supabase/admin";
import { checkUpload } from "@/lib/uploads";

export type ActionResult = { error?: string; ok?: boolean };

/** Every customer action first proves this browser may act on the order. */
async function authorise(ref: string) {
  const id = await authorisedOrderId(ref);
  if (!id) throw new AppError(404, "We couldn't find that order. Open it from the link in your email.");
  const bundle = await loadOrder(id, { forCustomer: true });
  if (!bundle) throw new AppError(404, "We couldn't find that order.");
  return bundle;
}

const fail = (e: unknown): ActionResult => ({
  error: e instanceof AppError ? e.message : "Something went wrong. Please try again.",
});

export async function acceptQuote(ref: string, version: number): Promise<ActionResult> {
  try {
    const b = await authorise(ref);
    await rpc("accept_quote", { p_order: b.order.id, p_quote_version: version, p_actor: customerActor(b.order.contact_email) });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

/** Bank transfer: creates the payment request the receipt will attach to. */
export async function uploadReceipt(ref: string, kind: "advance" | "balance", form: FormData): Promise<ActionResult> {
  try {
    const b = await authorise(ref);
    const file = await checkUpload(form.get("receipt"));
    if (!file.ok) return { error: file.error };
    const payment = await rpc<{ id: string }>("request_payment", {
      p_order: b.order.id,
      p_kind: kind,
      p_method: "bank_transfer",
      p_idempotency_key: randomUUID(),
    });
    const path = `${b.order.id}/${payment.id}-${Date.now()}.${file.ext}`;
    const { error } = await db().storage.from("receipts").upload(path, file.bytes, { contentType: file.mime });
    if (error) throw new AppError(500, "We couldn't store your receipt. Please try again.");
    await rpc("attach_receipt", { p_payment: payment.id, p_path: path, p_actor: customerActor(b.order.contact_email) });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export type GatewayForm = { action: string; fields: Record<string, string> };

/** Online payment: returns the signed form that sends the customer to PayHere. */
export async function startOnlinePayment(
  ref: string,
  kind: "advance" | "balance",
): Promise<ActionResult & { form?: GatewayForm }> {
  try {
    const cfg = payhereConfig();
    if (!cfg) return { error: "Online payment is not available yet. Please use bank transfer." };
    const b = await authorise(ref);
    const payment = await rpc<{ id: string; amount_minor: number; currency: string }>("request_payment", {
      p_order: b.order.id,
      p_kind: kind,
      p_method: "payhere",
      p_idempotency_key: randomUUID(),
    });
    const [first, ...rest] = b.order.contact_name.split(" ");
    const a = b.order.address;
    const fields: Record<string, string> = {
      merchant_id: cfg.merchantId,
      return_url: `${site.url}/orders/${ref}?payment=returned`,
      cancel_url: `${site.url}/orders/${ref}/pay?kind=${kind}&cancelled=1`,
      notify_url: `${site.url}/api/v1/webhooks/payhere`,
      order_id: payment.id,
      items: `${site.name} ${ref} ${kind}`,
      currency: payment.currency,
      amount: amountString(payment.amount_minor),
      first_name: first ?? "",
      last_name: rest.join(" ") || "-",
      email: b.order.contact_email,
      phone: b.order.contact_phone,
      address: a ? [a.line1, a.line2].filter(Boolean).join(", ") : (await getSettings()).pickup.address,
      city: a?.city ?? "Colombo",
      country: "Sri Lanka",
      custom_1: ref,
      custom_2: kind,
      hash: checkoutHash(cfg.merchantId, cfg.secret, payment.id, payment.amount_minor, payment.currency),
    };
    return { ok: true, form: { action: cfg.checkoutUrl, fields } };
  } catch (e) {
    return fail(e);
  }
}

export async function decideProof(
  ref: string,
  proofId: string,
  version: number,
  decision: "approved" | "changes_requested",
  comment: string,
): Promise<ActionResult> {
  try {
    const b = await authorise(ref);
    if (!b.proofs.some((p) => p.id === proofId)) throw new AppError(404, "Proof not found");
    await rpc("decide_proof", {
      p_proof: proofId,
      p_version: version,
      p_decision: decision,
      p_comment: comment.slice(0, 1000),
      p_actor: customerActor(b.order.contact_email),
    });
    const after = await loadOrder(b.order.id, { forCustomer: true });
    if (after?.order.status === "approved") {
      await notify({
        orderId: b.order.id,
        ref,
        to: b.order.contact_email,
        template: "design_approved",
        dedupeKey: `design_approved:${b.order.id}:${after.order.version}`,
        link: orderUrl(ref),
      });
    }
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}
