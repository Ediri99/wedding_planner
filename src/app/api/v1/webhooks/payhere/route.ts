import { NextResponse, type NextRequest } from "next/server";
import { notify, orderUrl } from "@/lib/notify";
import { parseAmount, payhereOutcome, verifyNotify } from "@/lib/payments/payhere";
import { db, rpc } from "@/lib/supabase/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * PayHere server-to-server payment notification (spec section 11).
 * The signature, amount, currency and our payment id are all checked in one
 * database transaction; a replayed notification is recorded once and never
 * credits twice. Always answers 200 so PayHere does not retry a request we
 * have deliberately ignored; failures are kept in payment_events.
 */
export async function POST(request: NextRequest) {
  const form = await request.formData();
  const fields: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") fields[k] = v;

  const valid = verifyNotify(fields);
  const paymentId = UUID.test(fields.order_id ?? "") ? fields.order_id : null;
  const amount = parseAmount(fields.payhere_amount ?? "");
  const { success, failed } = payhereOutcome(fields.status_code ?? "");
  const eventKey = `payhere:${fields.payment_id ?? "none"}:${fields.order_id ?? "none"}:${fields.status_code ?? ""}`;

  // Keep only what reconciliation needs; never card data.
  const payload = {
    order_id: fields.order_id,
    payment_id: fields.payment_id,
    payhere_amount: fields.payhere_amount,
    payhere_currency: fields.payhere_currency,
    status_code: fields.status_code,
    method: fields.method,
    status_message: fields.status_message,
  };

  try {
    const outcome = await rpc<string>("record_gateway_event", {
      p_provider: "payhere",
      p_event_key: eventKey,
      p_payment: paymentId,
      p_signature_valid: valid,
      p_success: success,
      p_failed: failed,
      p_amount: amount ?? -1,
      p_currency: fields.payhere_currency ?? "",
      p_provider_ref: fields.payment_id || null,
      p_payload: payload,
    });

    if (outcome === "credited" && paymentId) {
      const { data } = await db()
        .from("payments")
        .select("order_id, orders(public_ref, contact_email)")
        .eq("id", paymentId)
        .single();
      const row = data as unknown as { order_id: string; orders: { public_ref: string; contact_email: string } };
      await notify({
        orderId: row.order_id,
        ref: row.orders.public_ref,
        to: row.orders.contact_email,
        template: "payment_received",
        dedupeKey: `payment_received:${paymentId}`,
        link: orderUrl(row.orders.public_ref),
      });
    }
    if (outcome !== "credited" && outcome !== "duplicate") console.warn("[payhere] notification", outcome, payload.order_id);
  } catch (e) {
    console.error("[payhere] could not record notification", e);
    // 500 lets PayHere retry; the event key keeps the retry idempotent.
    return new NextResponse("error", { status: 500 });
  }
  return new NextResponse("ok", { status: 200 });
}
