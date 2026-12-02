"use server";

import { issueLinkToken } from "@/lib/orders/access";
import { accessUrl, notify } from "@/lib/notify";
import { db } from "@/lib/supabase/admin";

export type TrackState = { sent?: boolean; error?: string };

/**
 * Emails a fresh order link. Always answers the same way whether or not the
 * reference and email match, so it cannot be used to discover orders.
 * At most three links per order per hour (rate limit).
 */
export async function requestLink(_prev: TrackState, form: FormData): Promise<TrackState> {
  const ref = String(form.get("ref") ?? "").trim().toUpperCase().replace(/\s/g, "");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^MDV-[A-Z0-9]{6}$/.test(ref)) return { error: "Enter your reference, for example MDV-7K3P9Q" };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter the email you ordered with" };

  const { data } = await db().from("orders").select("id").eq("public_ref", ref).eq("contact_email", email).maybeSingle();
  const order = data as { id: string } | null;
  if (order) {
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db()
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .eq("order_id", order.id)
      .eq("template", "access_link")
      .gte("created_at", since);
    if ((count ?? 0) < 3) {
      const token = await issueLinkToken(order.id);
      await notify({
        orderId: order.id,
        ref,
        to: email,
        template: "access_link",
        dedupeKey: `access_link:${order.id}:${Date.now()}`,
        link: accessUrl(token),
      });
    }
  }
  return { sent: true };
}
