import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/supabase/admin";

/**
 * Guest access to orders (spec sections 11 and 12). An order is never opened
 * by its reference alone: the browser needs a session token, which it gets
 * either by submitting the order or by following an emailed link. Only
 * SHA-256 hashes of tokens are stored.
 */

const LINK_DAYS = 7;
const SESSION_DAYS = 30;
const cookieName = (ref: string) => `mdv_order_${ref.replace(/[^A-Z0-9-]/g, "")}`;

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

async function issue(orderId: string, purpose: "link" | "session", days: number) {
  const token = newToken();
  const { error } = await db()
    .from("order_access_tokens")
    .insert({
      order_id: orderId,
      token_hash: hashToken(token),
      purpose,
      expires_at: new Date(Date.now() + days * 86400000).toISOString(),
    } as never);
  if (error) throw error;
  return token;
}

/** A short-lived link token to put in an email. */
export const issueLinkToken = (orderId: string) => issue(orderId, "link", LINK_DAYS);

/** Gives this browser access to the order (call from a Server Action or Route Handler). */
export async function grantSession(orderId: string, ref: string) {
  const token = await issue(orderId, "session", SESSION_DAYS);
  (await cookies()).set(cookieName(ref), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/orders",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** Exchanges an emailed link token for a browser session. Returns the order ref. */
export async function redeemLinkToken(token: string): Promise<string | null> {
  const { data } = await db()
    .from("order_access_tokens")
    .select("id, order_id, expires_at, orders(public_ref)")
    .eq("token_hash", hashToken(token))
    .eq("purpose", "link")
    .maybeSingle();
  const row = data as { id: string; order_id: string; expires_at: string; orders: { public_ref: string } } | null;
  if (!row || new Date(row.expires_at) < new Date()) return null;
  await db().from("order_access_tokens").update({ last_used_at: new Date().toISOString() } as never).eq("id", row.id);
  await grantSession(row.order_id, row.orders.public_ref);
  return row.orders.public_ref;
}

/**
 * Returns the order id if this browser may see the order with this ref,
 * otherwise null. Callers show the same "not found" for both cases.
 */
export async function authorisedOrderId(ref: string): Promise<string | null> {
  const token = (await cookies()).get(cookieName(ref))?.value;
  if (!token) return null;
  const { data } = await db()
    .from("order_access_tokens")
    .select("order_id, expires_at, orders!inner(public_ref)")
    .eq("token_hash", hashToken(token))
    .eq("purpose", "session")
    .maybeSingle();
  const row = data as { order_id: string; expires_at: string; orders: { public_ref: string } } | null;
  if (!row || row.orders.public_ref !== ref || new Date(row.expires_at) < new Date()) return null;
  return row.order_id;
}

/** Customer label for the audit trail, without exposing the full address. */
export function customerActor(email: string) {
  const [user, domain] = email.split("@");
  return `customer:${user.slice(0, 2)}***@${domain}`;
}
