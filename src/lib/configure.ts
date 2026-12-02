import type { Product } from "./catalogue";
import type { MinorUnits } from "./money";
import {
  arrangements,
  borders,
  extras,
  flowers,
  holders,
  letteringFinishes,
  mirrors,
  shapes,
  sizes,
  type Configuration,
  type Option,
} from "./options";

export function defaultConfiguration(product: Product): Configuration {
  return {
    version: 1,
    size: "10in",
    shape: "round",
    mirror: "silver",
    flowers: "none",
    arrangement: "crescent",
    border: "classic",
    holder: product.holders[0],
    holderColour: "ivory",
    letteringStyle: "names",
    name1: "",
    name2: "",
    eventDate: "",
    quotation: "none",
    customQuotation: "",
    religious: "none",
    customReligious: "",
    font: "script",
    letteringColour: "espresso",
    finish: "standard",
    extras: [],
    instructions: "",
    referenceFile: "",
    requiredDate: "",
    ...product.defaults,
  };
}

/**
 * Compatibility rules. Returns the reason an option is unavailable, or null.
 * The studio hides incompatible options; the server repeats these checks.
 */
export function incompatibility(
  product: Product,
  config: Configuration,
  field: keyof Configuration,
  value: string,
): string | null {
  if (field === "holder" && !product.holders.includes(value)) {
    return `Not available for ${product.name}`;
  }
  if (field === "border" && value === "lace" && config.shape === "heart") {
    return "Lace can't follow the curve of a heart";
  }
  if (field === "arrangement" && value === "wreath" && config.flowers === "none") {
    return "Choose flowers first";
  }
  return null;
}

/**
 * Applying `field = value` may make another choice invalid. Returns the
 * dependent changes needed, so the studio can warn before making them.
 */
export function dependentChanges(
  product: Product,
  config: Configuration,
  field: keyof Configuration,
  value: string,
): { field: keyof Configuration; from: string; to: string; label: string }[] {
  const next = { ...config, [field]: value } as Configuration;
  const changes: { field: keyof Configuration; from: string; to: string; label: string }[] = [];
  if (next.shape === "heart" && next.border === "lace") {
    changes.push({ field: "border", from: "Scalloped lace", to: "classic", label: "Classic gold line" });
  }
  if (next.flowers === "none" && next.arrangement === "wreath") {
    changes.push({ field: "arrangement", from: "Full wreath", to: "crescent", label: "Crescent" });
  }
  return changes;
}

export type PriceLine = { label: string; amount: MinorUnits };

function charge(product: Product, list: Option[], id: string, prefix = ""): PriceLine | null {
  const option = list.find((o) => o.id === id);
  if (!option || option.price === 0 || product.included.includes(id)) return null;
  return { label: `${prefix}${option.label}`, amount: option.price };
}

/**
 * Price = base + compatible option charges (spec section 10). Delivery, rush
 * and discounts are added at checkout. This runs on the client for the
 * preview only; the server recalculates and ignores client totals.
 */
export function priceBreakdown(product: Product, config: Configuration) {
  const lines: PriceLine[] = [{ label: `${product.name} base price`, amount: product.basePrice }];
  const optional = [
    charge(product, sizes, config.size),
    charge(product, shapes, config.shape, "Shape: "),
    charge(product, mirrors, config.mirror),
    charge(product, flowers, config.flowers),
    charge(product, arrangements, config.arrangement, "Arrangement: "),
    charge(product, borders, config.border, "Border: "),
    charge(product, holders, config.holder),
    charge(product, letteringFinishes, config.finish, "Lettering: "),
    ...config.extras.map((id) => charge(product, extras, id)),
  ];
  for (const line of optional) if (line) lines.push(line);
  const total = lines.reduce((sum, l) => sum + l.amount, 0);
  return { lines, total };
}

export function namesLine(config: Configuration, placeholder = false) {
  const a = config.name1.trim() || (placeholder ? "Alex" : "");
  const b = config.name2.trim() || (placeholder ? "Sam" : "");
  if (config.letteringStyle === "initials") {
    return [a, b].filter(Boolean).map((n) => n[0]!.toUpperCase()).join(" & ");
  }
  return [a, b].filter(Boolean).join(" & ");
}

export function formatEventDate(iso: string) {
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}
