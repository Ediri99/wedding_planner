"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, use, useActionState, useEffect, useRef, useState } from "react";
import { browser } from "react-dom";
import { PlatePreview } from "@/components/plate/plate-preview";
import { Button, ButtonLink } from "@/components/ui/button";
import { SelectField, TextArea, TextField } from "@/components/ui/field";
import { bag, useBag } from "@/lib/bag";
import { deliveryFeeFor, districts, type BusinessSettings } from "@/lib/business";
import type { Product } from "@/lib/catalogue";
import type { OptionSet } from "@/lib/options";
import { formatEventDate, namesLine, priceBreakdown } from "@/lib/configure";
import { formatLkr } from "@/lib/money";
import { advanceFor } from "@/lib/orders/pricing";
import { submitOrder, type CheckoutState } from "./actions";

const DRAFT_KEY = "mdv-checkout-draft-v1";
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function CheckoutForm({
  products,
  options,
  delivery: deliveryRules,
  pickup,
}: {
  products: Product[];
  options: OptionSet;
  delivery: Pick<BusinessSettings, "deliveryFee" | "districtFees">;
  pickup: BusinessSettings["pickup"];
}) {
  use(browser("The bag is stored in this browser."));
  const router = useRouter();
  const items = useBag();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(submitOrder, {});
  const [draft] = useState<Record<string, string>>(() => {
    try {
      return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}");
    } catch {
      return {};
    }
  });
  const lines = items
    .map((item) => {
      const product = products.find((p) => p.slug === item.slug);
      return product ? { item, product, price: priceBreakdown(product, item.config, options) } : null;
    })
    .filter((l) => l !== null);

  const earliestEvent = lines.map((l) => l.item.config.eventDate).filter(Boolean).sort()[0] ?? "";
  const earliestNeeded = lines.map((l) => l.item.config.requiredDate).filter(Boolean).sort()[0] ?? "";
  const [fulfilment, setFulfilment] = useState(draft.fulfilment ?? "delivery");
  const [district, setDistrict] = useState(draft.district ?? "");
  const deliveryFee = deliveryFeeFor(deliveryRules, district);
  const [tomorrow] = useState(() => iso(new Date(Date.now() + 86400000)));
  const summaryRef = useRef<HTMLDivElement>(null);

  const fields = state.ok ? {} : (state.fields ?? {});
  const message = state.ok ? undefined : state.message;

  useEffect(() => {
    if (state.ok) {
      bag.clear();
      sessionStorage.removeItem(DRAFT_KEY);
      router.replace(`/orders/${state.ref}?submitted=1`);
    } else if (message) {
      summaryRef.current?.focus();
    }
  }, [state, message, router]);

  if (state.ok) {
    return <p role="status" className="text-taupe-deep">Request sent. Opening your order…</p>;
  }

  if (lines.length === 0) {
    return (
      <div className="rounded-lg border border-beige bg-white px-6 py-16 text-center">
        <h2 style={{ fontSize: "var(--text-h4)" }}>Your bag is empty</h2>
        <p className="mt-2 text-taupe-deep">Choose and personalise a design first.</p>
        <ButtonLink href="/shop" size="lg" className="mt-6">
          Explore the collection
        </ButtonLink>
      </div>
    );
  }

  const subtotal = lines.reduce((s, l) => s + l.price.total * l.item.quantity, 0);
  const delivery = fulfilment === "delivery" ? deliveryFee : 0;
  const advance = advanceFor(
    lines.map((l) => ({ lineTotal: l.price.total * l.item.quantity, advancePercent: l.product.advancePercent })),
    delivery,
  );
  const payload = JSON.stringify(items.map((i) => ({ slug: i.slug, config: i.config, quantity: i.quantity })));
  const errorList = Object.entries(fields);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    // Submitting manually keeps what the customer typed if there is an error.
    startTransition(() => action(data));
  }

  function saveDraft(e: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(e.currentTarget);
    const keep: Record<string, string> = {};
    for (const k of ["name", "email", "phone", "fulfilment", "line1", "line2", "city", "district", "postcode", "eventDate", "requiredDate", "note"]) {
      keep[k] = String(data.get(k) ?? "");
    }
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(keep));
  }

  return (
    <form method="post" onSubmit={onSubmit} onChange={saveDraft} noValidate className="grid-page gap-y-10">
      <input type="hidden" name="items" value={payload} />
      <div className="col-span-4 flex flex-col gap-10 lg:col-span-7">
        {message && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="rounded-md border border-error bg-white p-4 text-[15px] text-error"
          >
            <p className="font-semibold">{message}</p>
            {errorList.length > 0 && (
              <ul className="mt-2 list-disc pl-5">
                {errorList.map(([k, v]) => (
                  <li key={k}>
                    <a href={`#c-${k}`} className="underline">
                      {v}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 font-serif text-[26px]">Your details</legend>
          <TextField id="c-name" name="name" label="Full name" autoComplete="name" required defaultValue={draft.name} error={fields.name} />
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="c-email"
              name="email"
              type="email"
              label="Email"
              autoComplete="email"
              required
              defaultValue={draft.email}
              error={fields.email}
              helper="We send your private order link here."
            />
            <TextField
              id="c-phone"
              name="phone"
              type="tel"
              label="Mobile or WhatsApp"
              autoComplete="tel"
              required
              defaultValue={draft.phone}
              error={fields.phone}
            />
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 font-serif text-[26px]">Delivery or pickup</legend>
          <div className="grid gap-3 sm:grid-cols-2" id="c-fulfilment">
            {[
              { id: "delivery", label: "Islandwide delivery", hint: `Courier, ${district ? `${formatLkr(deliveryFee)} to ${district}` : `from ${formatLkr(deliveryFee)}`} (confirmed in your quote)` },
              { id: "pickup", label: "Pickup", hint: `${pickup.address}. ${pickup.hours}.` },
            ].map((o) => (
              <label
                key={o.id}
                className="flex cursor-pointer gap-3 rounded-md border border-taupe/60 bg-white p-4 has-[:checked]:border-espresso has-[:checked]:ring-1 has-[:checked]:ring-espresso"
              >
                <input
                  type="radio"
                  name="fulfilment"
                  value={o.id}
                  checked={fulfilment === o.id}
                  onChange={() => setFulfilment(o.id)}
                  className="mt-1 accent-espresso"
                />
                <span>
                  <span className="block text-label">{o.label}</span>
                  <span className="text-caption text-taupe-deep">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
          {fulfilment === "delivery" && (
            <>
              <TextField id="c-line1" name="line1" label="Street address" autoComplete="address-line1" required defaultValue={draft.line1} error={fields.line1} />
              <TextField id="c-line2" name="line2" label="Apartment, landmark (optional)" autoComplete="address-line2" defaultValue={draft.line2} />
              <div className="grid gap-5 sm:grid-cols-3">
                <TextField id="c-city" name="city" label="Town or city" autoComplete="address-level2" required defaultValue={draft.city} error={fields.city} />
                <SelectField id="c-district" name="district" label="District" required defaultValue={draft.district ?? ""} error={fields.district} onChange={(e) => setDistrict(e.target.value)}>
                  <option value="" disabled>
                    Choose…
                  </option>
                  {districts.map((d) => (
                    <option key={d}>{d}</option>
                  ))}
                </SelectField>
                <TextField id="c-postcode" name="postcode" label="Postcode (optional)" autoComplete="postal-code" defaultValue={draft.postcode} />
              </div>
            </>
          )}
        </fieldset>

        <fieldset className="flex flex-col gap-5">
          <legend className="mb-4 font-serif text-[26px]">Dates</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <TextField
              id="c-eventDate"
              name="eventDate"
              type="date"
              label="Event date"
              required
              min={tomorrow}
              defaultValue={draft.eventDate || earliestEvent}
              error={fields.eventDate}
            />
            <TextField
              id="c-requiredDate"
              name="requiredDate"
              type="date"
              label="Needed by"
              required
              min={tomorrow}
              defaultValue={draft.requiredDate || earliestNeeded}
              error={fields.requiredDate}
              helper="When it must be in your hands. We confirm this in your quote."
            />
          </div>
          <TextArea id="c-note" name="note" label="Anything else? (optional)" maxLength={1000} defaultValue={draft.note} />
        </fieldset>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-4 font-serif text-[26px]">Review</legend>
          <label className="flex gap-3 text-[15px]" id="c-terms">
            <input type="checkbox" name="terms" className="mt-1 h-5 w-5 accent-espresso" aria-invalid={fields.terms ? true : undefined} />
            <span>
              I understand this is a request: Maison de Vows will confirm availability and send a quotation. Personalised
              plates are made to order. I accept the{" "}
              <Link href="/terms" className="text-burgundy underline underline-offset-4">
                terms
              </Link>{" "}
              and{" "}
              <Link href="/privacy" className="text-burgundy underline underline-offset-4">
                privacy notice
              </Link>
              .
            </span>
          </label>
          {fields.terms && <p className="text-caption text-error">⚠ {fields.terms}</p>}
          <label className="flex gap-3 text-[15px] text-taupe-deep">
            <input type="checkbox" name="marketing" className="mt-1 h-5 w-5 accent-espresso" />
            <span>Send me occasional news and offers (optional, separate from order messages).</span>
          </label>
        </fieldset>

        <div className="flex flex-wrap items-center gap-4">
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Submitting…" : "Submit pre-order"}
          </Button>
          <Link href="/bag" className="text-label text-burgundy underline underline-offset-4">
            Back to bag
          </Link>
        </div>
      </div>

      <aside className="col-span-4 lg:col-span-5" aria-labelledby="co-summary">
        <div className="rounded-lg border border-beige bg-white p-6 lg:sticky lg:top-[96px]">
          <h2 id="co-summary" style={{ fontSize: "var(--text-h4)" }}>
            Your designs
          </h2>
          <ul className="mt-4 flex flex-col gap-4">
            {lines.map(({ item, product, price }) => (
              <li key={item.id} className="flex gap-3">
                <PlatePreview config={item.config} options={options} uid={`co-${item.id}`} label="" viewBox="16 16 368 368" className="aspect-square w-16 shrink-0 rounded bg-beige" />
                <div className="flex-1 text-[15px]">
                  <p className="text-label">
                    {product.name} {item.quantity > 1 && <span className="text-taupe-deep">× {item.quantity}</span>}
                  </p>
                  <p className="text-caption text-taupe-deep">
                    {namesLine(item.config)}
                    {item.config.eventDate && ` · ${formatEventDate(item.config.eventDate)}`}
                  </p>
                </div>
                <p className="text-[15px]">{formatLkr(price.total * item.quantity)}</p>
              </li>
            ))}
          </ul>
          <dl className="mt-6 flex flex-col gap-2 border-t border-beige pt-4 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-taupe-deep">Subtotal</dt>
              <dd>{formatLkr(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-taupe-deep">{fulfilment === "delivery" ? "Delivery" : "Pickup"}</dt>
              <dd>{formatLkr(delivery)}</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-beige pt-3 text-[17px] font-semibold">
              <dt>Estimated total</dt>
              <dd>{formatLkr(subtotal + delivery)}</dd>
            </div>
            <div className="flex justify-between text-taupe-deep">
              <dt>Advance when confirmed</dt>
              <dd>{formatLkr(advance)}</dd>
            </div>
            <div className="flex justify-between text-taupe-deep">
              <dt>Balance before dispatch</dt>
              <dd>{formatLkr(subtotal + delivery - advance)}</dd>
            </div>
          </dl>
          <p className="mt-4 text-caption text-taupe-deep">
            Estimate only. Your quotation confirms the price, any rush fee and your delivery date.
          </p>
        </div>
      </aside>
    </form>
  );
}
