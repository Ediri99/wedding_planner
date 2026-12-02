import { getProduct, type Product } from "@/lib/catalogue";
import { defaultConfiguration, incompatibility, priceBreakdown, type PriceLine } from "@/lib/configure";
import type { MinorUnits } from "@/lib/money";
import {
  arrangements,
  borders,
  extras,
  flowers,
  fonts,
  holderColours,
  holders,
  letteringColours,
  letteringFinishes,
  letteringStyles,
  MAX_NAME,
  MAX_QUOTE,
  mirrors,
  quotations,
  religiousWordings,
  shapes,
  sizes,
  type Configuration,
} from "@/lib/options";

/**
 * Server-side validation and pricing (spec sections 09 and 10). The browser
 * sends only product slugs, configurations and quantities; every price is
 * recalculated here and client totals are ignored.
 */

const choice: Partial<Record<keyof Configuration, readonly { id: string }[]>> = {
  size: sizes,
  shape: shapes,
  mirror: mirrors,
  flowers,
  arrangement: arrangements,
  border: borders,
  holder: holders,
  holderColour: holderColours,
  letteringStyle: letteringStyles,
  quotation: quotations,
  religious: religiousWordings,
  font: fonts,
  letteringColour: letteringColours,
  finish: letteringFinishes,
};

const isoDate = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

/** Rebuilds a configuration from untrusted input, keeping only known fields. */
export function validateConfiguration(
  product: Product,
  input: unknown,
): { ok: true; config: Configuration } | { ok: false; error: string } {
  if (!input || typeof input !== "object") return { ok: false, error: "Design details are missing" };
  const raw = input as Record<string, unknown>;
  const base = defaultConfiguration(product);
  const config: Configuration = {
    ...base,
    name1: str(raw.name1, MAX_NAME).trim(),
    name2: str(raw.name2, MAX_NAME).trim(),
    eventDate: str(raw.eventDate, 10),
    customQuotation: str(raw.customQuotation, MAX_QUOTE).trim(),
    customReligious: str(raw.customReligious, 40).trim(),
    instructions: str(raw.instructions, 500).trim(),
    referenceFile: str(raw.referenceFile, 200),
    requiredDate: str(raw.requiredDate, 10),
    extras: [],
  };

  for (const [field, list] of Object.entries(choice) as [keyof Configuration, readonly { id: string }[]][]) {
    const value = raw[field];
    if (typeof value !== "string" || !list.some((o) => o.id === value)) {
      return { ok: false, error: `Unknown choice for ${String(field)}` };
    }
    (config as Record<string, unknown>)[field] = value;
  }
  if (Array.isArray(raw.extras)) {
    const ids = [...new Set(raw.extras.filter((x): x is string => typeof x === "string"))];
    if (ids.some((id) => !extras.some((e) => e.id === id))) return { ok: false, error: "Unknown extra" };
    config.extras = ids;
  }

  for (const field of Object.keys(choice) as (keyof Configuration)[]) {
    const reason = incompatibility(product, config, field, String(config[field]));
    if (reason) return { ok: false, error: `${product.name}: ${reason}` };
  }

  if (!config.name1 || !config.name2) return { ok: false, error: `${product.name}: both names are required` };
  if (!isoDate.test(config.eventDate)) return { ok: false, error: `${product.name}: event date is required` };
  if (config.quotation === "custom" && !config.customQuotation) {
    return { ok: false, error: `${product.name}: write the quotation or choose none` };
  }
  if (config.religious === "custom" && !config.customReligious) {
    return { ok: false, error: `${product.name}: write the wording or choose none` };
  }
  if (config.requiredDate && !isoDate.test(config.requiredDate)) config.requiredDate = "";
  return { ok: true, config };
}

export type PricedItem = {
  product: Product;
  config: Configuration;
  quantity: number;
  lines: PriceLine[];
  unit: MinorUnits;
  lineTotal: MinorUnits;
};

export function priceItem(slug: string, config: unknown, quantity: unknown):
  | { ok: true; item: PricedItem }
  | { ok: false; error: string } {
  const product = getProduct(slug);
  if (!product || product.status === "archived") return { ok: false, error: "A design in your bag is no longer available" };
  const qty = Number(quantity);
  if (!Number.isInteger(qty) || qty < 1 || qty > 10) return { ok: false, error: "Quantity must be between 1 and 10" };
  const valid = validateConfiguration(product, config);
  if (!valid.ok) return valid;
  const { lines, total } = priceBreakdown(product, valid.config);
  return { ok: true, item: { product, config: valid.config, quantity: qty, lines, unit: total, lineTotal: total * qty } };
}

/** Rounds minor units to whole rupees (customers never see cents). */
const wholeRupees = (minor: number) => Math.round(minor / 100) * 100;

/**
 * Advance = each item's own percentage of its line total, plus the highest
 * item percentage of delivery (spec example: 60% of 4,540 = 2,724).
 * Capped at the total.
 */
export function advanceFor(items: { lineTotal: MinorUnits; advancePercent: number }[], delivery: MinorUnits) {
  const itemsAdvance = items.reduce((sum, i) => sum + (i.lineTotal * i.advancePercent) / 100, 0);
  const maxPct = Math.max(0, ...items.map((i) => i.advancePercent));
  const total = items.reduce((s, i) => s + i.lineTotal, 0) + delivery;
  return Math.min(total, wholeRupees(itemsAdvance + (delivery * maxPct) / 100));
}
