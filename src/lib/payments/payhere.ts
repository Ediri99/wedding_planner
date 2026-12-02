import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

/**
 * PayHere hosted checkout (spec section 11), sandbox by default.
 *
 * The browser is sent to PayHere's page with a signed form; card details
 * never touch our server. PayHere then calls our notify URL server-to-server;
 * only that signed callback can mark a payment as paid. The browser's return
 * to our site is not treated as proof.
 *
 * Signature scheme per PayHere's checkout docs (verify against the current
 * docs when the merchant account is approved):
 *   hash   = UPPER(MD5(merchant_id + order_id + amount(2dp) + currency + UPPER(MD5(secret))))
 *   md5sig = UPPER(MD5(merchant_id + order_id + payhere_amount + payhere_currency + status_code + UPPER(MD5(secret))))
 *
 * With no PAYHERE_MERCHANT_ID set in development, a local simulator stands in
 * for PayHere so the whole flow can be tested (see /api/v1/dev/payhere).
 */

const md5 = (s: string) => createHash("md5").update(s).digest("hex").toUpperCase();

export function payhereConfig() {
  const merchantId = process.env.PAYHERE_MERCHANT_ID;
  const secret = process.env.PAYHERE_MERCHANT_SECRET;
  const live = process.env.PAYHERE_MODE === "live";
  if (merchantId && secret) {
    return {
      mode: live ? ("live" as const) : ("sandbox" as const),
      merchantId,
      secret,
      checkoutUrl: live ? "https://www.payhere.lk/pay/checkout" : "https://sandbox.payhere.lk/pay/checkout",
    };
  }
  if (process.env.NODE_ENV !== "production") {
    return { mode: "simulator" as const, merchantId: "SIMULATOR", secret: "simulator-secret", checkoutUrl: "/api/v1/dev/payhere" };
  }
  return null;
}

/** "2724.00" from 272400 minor units. */
export const amountString = (minor: number) => (minor / 100).toFixed(2);

export function checkoutHash(merchantId: string, secret: string, orderId: string, minor: number, currency: string) {
  return md5(merchantId + orderId + amountString(minor) + currency + md5(secret));
}

export function notifySignature(
  merchantId: string,
  secret: string,
  f: { order_id: string; payhere_amount: string; payhere_currency: string; status_code: string },
) {
  return md5(merchantId + f.order_id + f.payhere_amount + f.payhere_currency + f.status_code + md5(secret));
}

export function verifyNotify(fields: Record<string, string>) {
  const cfg = payhereConfig();
  if (!cfg || fields.merchant_id !== cfg.merchantId) return false;
  const expected = notifySignature(cfg.merchantId, cfg.secret, {
    order_id: fields.order_id ?? "",
    payhere_amount: fields.payhere_amount ?? "",
    payhere_currency: fields.payhere_currency ?? "",
    status_code: fields.status_code ?? "",
  });
  const got = (fields.md5sig ?? "").toUpperCase();
  return got.length === expected.length && timingSafeEqual(Buffer.from(got), Buffer.from(expected));
}

/** PayHere status codes: 2 success, 0 pending, -1 cancelled, -2 failed, -3 charged back. */
export const payhereOutcome = (code: string) => ({ success: code === "2", failed: code === "-1" || code === "-2" });

/** Parses "2724.00" into minor units without floating-point drift. */
export function parseAmount(s: string): number | null {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(s.trim());
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "0").padEnd(2, "0"));
}
