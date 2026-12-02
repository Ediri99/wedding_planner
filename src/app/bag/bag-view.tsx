"use client";

import Link from "next/link";
import { use, useState } from "react";
import { browser } from "react-dom";
import { PlatePreview } from "@/components/plate/plate-preview";
import { Button, ButtonLink } from "@/components/ui/button";
import { MinusIcon, PlusIcon } from "@/components/ui/icons";
import { bag, useBag, type BagItem } from "@/lib/bag";
import type { Product } from "@/lib/catalogue";
import { formatEventDate, namesLine, priceBreakdown } from "@/lib/configure";
import { formatLkr } from "@/lib/money";
import { labelOf, type OptionSet } from "@/lib/options";

/**
 * Shopping bag (spec section 30). Prices are recalculated from the current
 * catalogue on every render rather than trusted from storage; in the real
 * build the server revalidates them again at checkout.
 */
export function BagView({ products, options }: { products: Product[]; options: OptionSet }) {
  use(browser("The bag is stored in this browser."));
  const items = useBag();
  const lines = items
    .map((item) => {
      const product = products.find((p) => p.slug === item.slug);
      return product ? { item, product, price: priceBreakdown(product, item.config, options) } : null;
    })
    .filter((l) => l !== null);
  const unavailable = items.length - lines.length;
  const subtotal = lines.reduce((sum, l) => sum + l.price.total * l.item.quantity, 0);
  const count = lines.reduce((n, l) => n + l.item.quantity, 0);

  if (lines.length === 0) {
    return (
      <div className="rounded-lg border border-beige bg-white px-6 py-16 text-center">
        <h2 style={{ fontSize: "var(--text-h4)" }}>Your bag is empty</h2>
        <p className="mt-2 text-taupe-deep">Choose a design and personalise it, and it will wait for you here.</p>
        <ButtonLink href="/shop" size="lg" className="mt-6">
          Explore the collection
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="grid-page gap-y-10">
      <div className="col-span-4 lg:col-span-8">
        {unavailable > 0 && (
          <p role="status" className="mb-6 rounded-md border border-warning bg-white p-4 text-[15px] text-warning">
            {unavailable === 1 ? "One design" : `${unavailable} designs`} in your bag is no longer available and
            has been left out.
          </p>
        )}
        <ul className="flex flex-col divide-y divide-beige border-y border-beige">
          {lines.map(({ item, product, price }) => (
            <BagLine key={item.id} item={item} product={product} options={options} total={price.total} breakdown={price.lines} />
          ))}
        </ul>
      </div>

      <aside className="col-span-4 lg:col-span-4" aria-labelledby="summary-heading">
        <div className="rounded-lg border border-beige bg-white p-6 lg:sticky lg:top-[96px]">
          <h2 id="summary-heading" style={{ fontSize: "var(--text-h4)" }}>
            Order summary
          </h2>
          <dl className="mt-4 flex flex-col gap-2 text-[15px]">
            <div className="flex justify-between">
              <dt className="text-taupe-deep">
                {count} {count === 1 ? "plate" : "plates"}
              </dt>
              <dd>{formatLkr(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-taupe-deep">Delivery</dt>
              <dd className="text-taupe-deep">Calculated at checkout</dd>
            </div>
            <div className="mt-2 flex justify-between border-t border-beige pt-3 text-[17px] font-semibold">
              <dt>Order subtotal</dt>
              <dd>{formatLkr(subtotal)}</dd>
            </div>
          </dl>
          <div className="mt-6 flex flex-col">
            <ButtonLink href="/checkout" size="lg">
              Continue to checkout
            </ButtonLink>
          </div>
          <p className="mt-4 text-caption text-taupe-deep">
            Submitting a pre-order is a request, not a booking. We confirm your date, then send a quotation
            with the advance and balance before you pay anything.
          </p>
          <Link href="/shop" className="mt-4 inline-block text-label text-burgundy underline underline-offset-4">
            Continue shopping
          </Link>
        </div>
      </aside>
    </div>
  );
}

function BagLine({
  item,
  product,
  options,
  total,
  breakdown,
}: {
  item: BagItem;
  product: Product;
  options: OptionSet;
  total: number;
  breakdown: { label: string; amount: number }[];
}) {
  const [confirming, setConfirming] = useState(false);
  const c = item.config;
  const names = namesLine(c);
  const details = [
    labelOf(options.shape, c.shape),
    labelOf(options.flowers, c.flowers),
    labelOf(options.border, c.border),
    labelOf(options.holder, c.holder),
  ];
  return (
    <li className="flex gap-4 py-6 sm:gap-6">
      <Link
        href={`/shop/${product.slug}/customize?edit=${item.id}`}
        className="block w-28 shrink-0 self-start overflow-hidden rounded-md bg-beige sm:w-36"
        aria-label={`Edit ${product.name} for ${names}`}
      >
        <PlatePreview config={c} options={options} uid={`bag-${item.id}`} label="" viewBox="16 16 368 368" className="aspect-square w-full" />
      </Link>
      <div className="flex flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-[22px]">
              {product.name} <span className="font-sans text-[15px] font-normal text-taupe-deep">/ {names}</span>
            </h3>
            {c.eventDate && <p className="text-caption text-taupe-deep">Event {formatEventDate(c.eventDate)}</p>}
          </div>
          <p className="text-label" aria-label={`Line total ${formatLkr(total * item.quantity)}`}>
            {formatLkr(total * item.quantity)}
          </p>
        </div>
        <p className="text-caption text-taupe-deep">{details.join(" · ")}</p>
        <details className="text-caption">
          <summary className="cursor-pointer text-taupe-deep underline underline-offset-4">Base + options</summary>
          <dl className="mt-2 flex max-w-sm flex-col gap-1">
            {breakdown.map((l) => (
              <div key={l.label} className="flex justify-between gap-4">
                <dt>{l.label}</dt>
                <dd>{formatLkr(l.amount)}</dd>
              </div>
            ))}
          </dl>
        </details>

        <div className="mt-2 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center rounded-md border border-taupe/60" role="group" aria-label={`Quantity of ${product.name}`}>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center disabled:text-taupe"
              aria-label="Decrease quantity"
              disabled={item.quantity <= 1}
              onClick={() => bag.setQuantity(item.id, item.quantity - 1)}
            >
              <MinusIcon width={18} height={18} />
            </button>
            <span className="w-8 text-center text-label" aria-live="polite">
              {item.quantity}
            </span>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center disabled:text-taupe"
              aria-label="Increase quantity"
              disabled={item.quantity >= 10}
              onClick={() => bag.setQuantity(item.id, item.quantity + 1)}
            >
              <PlusIcon width={18} height={18} />
            </button>
          </div>
          <Link
            href={`/shop/${product.slug}/customize?edit=${item.id}`}
            className="text-label text-burgundy underline underline-offset-4"
          >
            Edit design
          </Link>
          {confirming ? (
            <span className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm removal">
              <span className="text-caption">Remove this design?</span>
              <Button variant="secondary" onClick={() => bag.remove(item.id)}>
                Remove
              </Button>
              <Button variant="text" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </span>
          ) : (
            <Button variant="text" onClick={() => setConfirming(true)}>
              Remove
            </Button>
          )}
        </div>
        <p className="text-caption text-taupe-deep">Quantity is for identical plates. For a different name or date, add a new design.</p>
      </div>
    </li>
  );
}
