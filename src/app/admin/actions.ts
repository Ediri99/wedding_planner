"use server";

import { createHash } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/admin/auth";
import { formatEventDate, namesLine } from "@/lib/configure";
import { lkr } from "@/lib/money";
import { loadOrder } from "@/lib/orders/data";
import { wording } from "@/lib/orders/design";
import { notify, orderUrl } from "@/lib/notify";
import { createClient } from "@/lib/supabase/server";
import { AppError, db, rpc } from "@/lib/supabase/admin";
import { checkUpload } from "@/lib/uploads";

export type AdminResult = { error?: string; ok?: boolean };

const fail = (e: unknown): AdminResult => ({ error: e instanceof AppError ? e.message : "Something went wrong." });
const rupees = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0) throw new AppError(400, "Amounts must be zero or more");
  return lkr(n);
};

export async function signIn(_prev: AdminResult, form: FormData): Promise<AdminResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return { error: "Email or password is incorrect." };
  redirect("/admin/orders");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

async function orderFor(orderId: string) {
  const b = await loadOrder(orderId, { forCustomer: false });
  if (!b) throw new AppError(404, "Order not found");
  return b;
}

export async function issueQuote(orderId: string, version: number, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("owner");
    const b = await orderFor(orderId);
    const validDays = Number(form.get("validDays") ?? 5);
    await rpc("issue_quote", {
      p_order: orderId,
      p_expected_version: version,
      p_delivery: rupees(form.get("delivery")),
      p_rush: rupees(form.get("rush")),
      p_discount: rupees(form.get("discount")),
      p_advance: rupees(form.get("advance")),
      p_proposed_date: String(form.get("proposedDate") ?? ""),
      p_valid_until: new Date(Date.now() + Math.max(1, Math.min(30, validDays)) * 86400000).toISOString(),
      p_revision_allowance: Number(form.get("revisions") ?? 2),
      p_note: String(form.get("note") ?? "").slice(0, 1000),
      p_actor: staff.userId,
      p_actor_label: staff.label,
    });
    const after = await orderFor(orderId);
    await notify({
      orderId,
      ref: b.order.public_ref,
      to: b.order.contact_email,
      template: "quote_ready",
      dedupeKey: `quote_ready:${after.quote?.id}`,
      link: orderUrl(b.order.public_ref),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function verifyPayment(paymentId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("finance");
    const p = await rpc<{ order_id: string }>("verify_payment", {
      p_payment: paymentId,
      p_amount: rupees(form.get("amount")),
      p_bank_reference: String(form.get("bankReference") ?? ""),
      p_paid_at: new Date(String(form.get("paidAt") || new Date().toISOString())).toISOString(),
      p_actor: staff.userId,
      p_actor_label: staff.label,
    });
    const b = await orderFor(p.order_id);
    await notify({
      orderId: p.order_id,
      ref: b.order.public_ref,
      to: b.order.contact_email,
      template: "payment_received",
      dedupeKey: `payment_received:${paymentId}`,
      link: orderUrl(b.order.public_ref),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function rejectPayment(paymentId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("finance");
    const p = await rpc<{ order_id: string; rejection_reason: string }>("reject_payment", {
      p_payment: paymentId,
      p_reason: String(form.get("reason") ?? "").slice(0, 300),
      p_actor: staff.userId,
      p_actor_label: staff.label,
    });
    const b = await orderFor(p.order_id);
    await notify({
      orderId: p.order_id,
      ref: b.order.public_ref,
      to: b.order.contact_email,
      template: "payment_rejected",
      dedupeKey: `payment_rejected:${paymentId}:${Date.now()}`,
      link: orderUrl(b.order.public_ref),
      extra: p.rejection_reason,
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function uploadProof(itemId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("designer");
    const file = await checkUpload(form.get("file"));
    if (!file.ok) return { error: file.error };
    const { data: itemRow } = await db().from("order_items").select("order_id, config").eq("id", itemId).single();
    const item = itemRow as unknown as { order_id: string; config: Parameters<typeof namesLine>[0] };
    const spec = {
      names: namesLine(item.config),
      date: formatEventDate(item.config.eventDate),
      wording: wording(item.config),
      summary: `${namesLine(item.config)}, ${formatEventDate(item.config.eventDate)}`,
    };
    const hash = createHash("sha256").update(file.bytes).update(JSON.stringify(spec)).digest("hex");
    const path = `${item.order_id}/${itemId}/${Date.now()}.${file.ext}`;
    const { error } = await db().storage.from("proofs").upload(path, file.bytes, { contentType: file.mime });
    if (error) throw new AppError(500, "Could not store the proof file");
    await rpc("add_proof", {
      p_item: itemId,
      p_file_path: path,
      p_mime: file.mime,
      p_spec: spec,
      p_spec_hash: hash,
      p_note: String(form.get("note") ?? "").slice(0, 1000),
      p_actor: staff.userId,
      p_actor_label: staff.label,
    });
    const b = await orderFor(item.order_id);
    await notify({
      orderId: item.order_id,
      ref: b.order.public_ref,
      to: b.order.contact_email,
      template: "proof_ready",
      dedupeKey: `proof_ready:${hash}`,
      link: orderUrl(b.order.public_ref),
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function transitionOrder(orderId: string, version: number, form: FormData): Promise<AdminResult> {
  try {
    const to = String(form.get("to") ?? "");
    const staff = await requireRole("fulfilment");
    const o = await rpc<{ status: string; public_ref: string; contact_email: string }>("transition_order", {
      p_order: orderId,
      p_expected_version: version,
      p_to: to,
      p_reason: String(form.get("reason") ?? "").slice(0, 500),
      p_exception: form.get("exception") === "on",
      p_actor: staff.userId,
      p_actor_label: staff.label,
    });
    const template =
      o.status === "awaiting_balance"
        ? "balance_due"
        : o.status === "dispatched" || o.status === "pickup_ready"
          ? "ready"
          : o.status === "on_hold" || o.status === "cancelled"
            ? "order_update"
            : null;
    if (template) {
      await notify({
        orderId,
        ref: o.public_ref,
        to: o.contact_email,
        template,
        dedupeKey: `${template}:${orderId}:${version}`,
        link: orderUrl(o.public_ref),
      });
    }
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

export async function addNote(orderId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("owner", "catalogue", "designer", "finance", "fulfilment");
    const message = String(form.get("note") ?? "").trim().slice(0, 1000);
    if (!message) return { error: "Write a note first" };
    await rpc("log_event", {
      p_order: orderId,
      p_kind: "note",
      p_from: null,
      p_to: null,
      p_message: message,
      p_actor: staff.label,
      p_internal: true,
    });
  } catch (e) {
    return fail(e);
  }
  refresh();
  return { ok: true };
}

/** Short-lived link to a private receipt or proof, for staff. */
export async function fileLink(bucket: "receipts" | "proofs", path: string): Promise<string | null> {
  await requireRole("owner", "finance", "designer", "fulfilment");
  const { data } = await db().storage.from(bucket).createSignedUrl(path, 300);
  return data?.signedUrl ?? null;
}
