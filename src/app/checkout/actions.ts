"use server";

import { randomInt } from "node:crypto";
import { deliveryFeeFor, districts } from "@/lib/business";
import { getCatalogue } from "@/lib/catalogue-data";
import { customerActor, grantSession, issueLinkToken } from "@/lib/orders/access";
import { advanceFor, priceItem, type PricedItem } from "@/lib/orders/pricing";
import { accessUrl, notify } from "@/lib/notify";
import { AppError, rpc } from "@/lib/supabase/admin";

export type CheckoutState = {
  ok?: false;
  message?: string;
  fields?: Record<string, string>;
} | { ok: true; ref: string };

const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newRef = () => `MDV-${Array.from({ length: 6 }, () => REF_ALPHABET[randomInt(REF_ALPHABET.length)]).join("")}`;
const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const today = () => new Date().toISOString().slice(0, 10);

/**
 * Submits a pre-order (spec section 11). This creates a request awaiting the
 * owner's capacity review, not a confirmed booking, and takes no payment.
 */
export async function submitOrder(_prev: CheckoutState, form: FormData): Promise<CheckoutState> {
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const fields: Record<string, string> = {};

  const name = get("name");
  const email = get("email").toLowerCase();
  const phone = get("phone").replace(/[^\d+]/g, "");
  const fulfilment = get("fulfilment");
  const eventDate = get("eventDate");
  const requiredDate = get("requiredDate");
  const note = get("note").slice(0, 1000);

  if (!name) fields.name = "Enter your name";
  else if (name.length > 120) fields.name = "Name is too long";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fields.email = "Enter a valid email address";
  if (phone.length < 9 || phone.length > 15) fields.phone = "Enter a phone number we can reach you on";
  if (fulfilment !== "delivery" && fulfilment !== "pickup") fields.fulfilment = "Choose delivery or pickup";

  let address = null;
  if (fulfilment === "delivery") {
    const a = {
      line1: get("line1").slice(0, 120),
      line2: get("line2").slice(0, 120),
      city: get("city").slice(0, 60),
      district: get("district"),
      postcode: get("postcode").slice(0, 10),
    };
    if (!a.line1) fields.line1 = "Enter the street address";
    if (!a.city) fields.city = "Enter the town or city";
    if (!(districts as readonly string[]).includes(a.district)) fields.district = "Choose a district";
    address = a;
  }

  if (!isoDate.test(eventDate)) fields.eventDate = "Enter your event date";
  else if (eventDate <= today()) fields.eventDate = "Event date must be in the future";
  if (!isoDate.test(requiredDate)) fields.requiredDate = "Enter the date you need it by";
  else if (requiredDate <= today()) fields.requiredDate = "Choose a date after today";
  else if (isoDate.test(eventDate) && requiredDate > eventDate) fields.requiredDate = "This must be on or before your event date";
  if (form.get("terms") !== "on") fields.terms = "Please accept the terms to continue";

  // Re-price every item from the catalogue; anything sent from the browser other
  // than the design choices and quantity is ignored.
  const cat = await getCatalogue();
  const priced: PricedItem[] = [];
  try {
    const raw = JSON.parse(get("items") || "[]") as { slug?: unknown; config?: unknown; quantity?: unknown }[];
    if (!Array.isArray(raw) || raw.length === 0) return { message: "Your bag is empty." };
    if (raw.length > 20) return { message: "Please split very large orders, or contact us." };
    for (const r of raw) {
      const res = priceItem(cat, String(r.slug ?? ""), r.config, r.quantity);
      if (!res.ok) return { message: res.error, fields };
      priced.push(res.item);
    }
  } catch {
    return { message: "We could not read your bag. Please refresh the page." };
  }

  if (Object.keys(fields).length) return { message: "Please check the highlighted fields.", fields };

  const delivery = fulfilment === "delivery" ? deliveryFeeFor(cat.settings, address?.district) : 0;
  const subtotal = priced.reduce((s, i) => s + i.lineTotal, 0);
  const advance = advanceFor(priced.map((i) => ({ lineTotal: i.lineTotal, advancePercent: i.product.advancePercent })), delivery);
  const items = priced.map((i) => ({
    product_code: i.product.code,
    product_slug: i.product.slug,
    product_name: i.product.name,
    quantity: i.quantity,
    config: i.config,
    price_lines: i.lines,
    unit_price_minor: i.unit,
    line_total_minor: i.lineTotal,
    advance_percent: i.product.advancePercent,
  }));

  let order: { id: string; public_ref: string } | null = null;
  for (let attempt = 0; attempt < 3 && !order; attempt++) {
    try {
      order = await rpc<{ id: string; public_ref: string }>("create_order", {
        p_order: {
          public_ref: newRef(),
          contact_name: name,
          contact_email: email,
          contact_phone: phone,
          fulfilment,
          address,
          event_date: eventDate,
          required_date: requiredDate,
          customer_note: note,
          estimate_subtotal_minor: subtotal,
          estimate_delivery_minor: delivery,
          estimate_total_minor: subtotal + delivery,
          estimate_advance_minor: advance,
          pricing_version: cat.pricingVersion,
          terms_version: cat.settings.termsVersion,
          marketing_opt_in: form.get("marketing") === "on",
        },
        p_items: items,
        p_actor: customerActor(email),
      });
    } catch (e) {
      // A reference collision is retried with a new one; anything else is reported.
      if (!(e instanceof AppError) || e.status !== 500) return { message: (e as Error).message };
    }
  }
  if (!order) return { message: "We could not submit your request. Please try again." };

  await grantSession(order.id, order.public_ref);
  const token = await issueLinkToken(order.id);
  await notify({
    orderId: order.id,
    ref: order.public_ref,
    to: email,
    template: "request_received",
    dedupeKey: `request_received:${order.id}`,
    link: accessUrl(token),
  });
  return { ok: true, ref: order.public_ref };
}
