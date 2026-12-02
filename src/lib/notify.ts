import "server-only";
import { issueLinkToken } from "@/lib/orders/access";
import { site } from "@/lib/site";
import { db } from "@/lib/supabase/admin";

/**
 * Transactional email through an outbox (spec section 14). Each message is
 * queued once per dedupe key, sent through Resend, and marked sent or failed
 * so staff can resend. Without RESEND_API_KEY (local development) messages
 * are logged to the server console instead and marked "skipped".
 */

export type Template =
  | "request_received"
  | "access_link"
  | "quote_ready"
  | "payment_received"
  | "payment_rejected"
  | "proof_ready"
  | "design_approved"
  | "balance_due"
  | "ready"
  | "order_update";

const copy: Record<Template, { subject: string; body: string }> = {
  request_received: {
    subject: "We have your request",
    body: "Thank you. We will review your design and required date, then send your quotation.",
  },
  access_link: { subject: "Your order link", body: "Use the button below to view your order." },
  quote_ready: {
    subject: "Your quotation is ready",
    body: "Your personalised quotation is ready. Review the details and validity.",
  },
  payment_received: {
    subject: "Payment confirmed",
    body: "Thank you. Your payment has been verified.",
  },
  payment_rejected: {
    subject: "We could not verify your receipt",
    body: "We could not match your bank receipt. Please review the note on your order and upload it again.",
  },
  proof_ready: { subject: "Your design proof is ready", body: "Your design proof is ready. Please check names and dates." },
  design_approved: {
    subject: "Design approved",
    body: "Your design is approved. We are preparing your ring plate.",
  },
  balance_due: {
    subject: "Your ring plate is ready for the balance",
    body: "Your ring plate has passed inspection. Please settle the balance.",
  },
  ready: { subject: "Your order is on its way", body: "Your order is ready. View your delivery or collection details." },
  order_update: { subject: "An update on your order", body: "We need to update your order. Please review the next steps." },
};

const escape = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function render(template: Template, ref: string, link: string, extra?: string) {
  const { subject, body } = copy[template];
  const text = `${body}${extra ? `\n\n${extra}` : ""}\n\nOrder ${ref}\n${link}\n\n${site.name}`;
  const html = `<div style="font-family:Georgia,serif;color:#302822;max-width:520px;margin:auto;padding:24px">
<p style="font-size:20px">${escape(site.name)}</p>
<p>${escape(body)}</p>${extra ? `<p>${escape(extra)}</p>` : ""}
<p>Order <strong>${escape(ref)}</strong></p>
<p><a href="${escape(link)}" style="display:inline-block;background:#302822;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none">View your order</a></p>
<p style="font-size:12px;color:#6E6053">This link is personal to you. Please don't forward it.</p></div>`;
  return { subject: `${subject} (${ref})`, text, html };
}

async function deliver(to: string, msg: { subject: string; text: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { state: "skipped" as const, error: "RESEND_API_KEY not set" };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? `${site.name} <onboarding@resend.dev>`,
      to: [to],
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
    }),
  });
  if (!res.ok) return { state: "failed" as const, error: `${res.status} ${(await res.text()).slice(0, 300)}` };
  return { state: "sent" as const, error: null };
}

/**
 * Queues and sends one email. A repeated dedupe key does nothing, so callers
 * can safely retry. `link` is the order URL including any access token.
 */
export async function notify(opts: {
  orderId: string;
  ref: string;
  to: string;
  template: Template;
  dedupeKey: string;
  link: string;
  extra?: string;
}) {
  const { data, error } = await db()
    .from("notifications")
    .insert({
      order_id: opts.orderId,
      template: opts.template,
      recipient: opts.to,
      dedupe_key: opts.dedupeKey,
      payload: { ref: opts.ref, extra: opts.extra ?? null },
    } as never)
    .select("id")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return; // already queued
    console.error("[notify] queue failed", error);
    return;
  }
  const id = (data as unknown as { id: string }).id;
  const msg = render(opts.template, opts.ref, opts.link, opts.extra);
  let result: { state: "sent" | "failed" | "skipped"; error: string | null };
  try {
    result = await deliver(opts.to, msg);
  } catch (e) {
    result = { state: "failed", error: String(e) };
  }
  if (result.state === "skipped" && process.env.NODE_ENV !== "production") {
    console.info(`[notify] (not sent, no RESEND_API_KEY) to=${opts.to} "${msg.subject}" ${opts.link}`);
  }
  await db()
    .from("notifications")
    .update({
      state: result.state,
      attempts: 1,
      last_error: result.error,
      sent_at: result.state === "sent" ? new Date().toISOString() : null,
    } as never)
    .eq("id", id);
}

export const orderUrl = (ref: string) => `${site.url}/orders/${ref}`;
export const accessUrl = (token: string) => `${site.url}/orders/access?token=${encodeURIComponent(token)}`;

/**
 * Sends a queued message again (spec section 14: manual resend). The link
 * is a fresh private access link, since the original token is not stored.
 */
export async function resendNotification(id: string): Promise<"sent" | "failed" | "skipped"> {
  const { data } = await db()
    .from("notifications")
    .select("id, order_id, template, recipient, payload, attempts")
    .eq("id", id)
    .maybeSingle();
  const n = data as {
    id: string;
    order_id: string | null;
    template: Template;
    recipient: string;
    payload: { ref?: string; extra?: string | null };
    attempts: number;
  } | null;
  if (!n || !n.order_id || !n.payload.ref) throw new Error("Notification not found");
  const link = accessUrl(await issueLinkToken(n.order_id));
  const msg = render(n.template, n.payload.ref, link, n.payload.extra ?? undefined);
  let result: { state: "sent" | "failed" | "skipped"; error: string | null };
  try {
    result = await deliver(n.recipient, msg);
  } catch (e) {
    result = { state: "failed", error: String(e) };
  }
  await db()
    .from("notifications")
    .update({
      state: result.state,
      attempts: n.attempts + 1,
      last_error: result.error,
      sent_at: result.state === "sent" ? new Date().toISOString() : null,
    } as never)
    .eq("id", id);
  return result.state;
}
