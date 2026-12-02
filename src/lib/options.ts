import { lkr, type MinorUnits } from "./money";

/**
 * Customization options for the studio (spec section 09).
 *
 * All charges are ILLUSTRATIVE prototype values. Only the border (LKR 400) and
 * lettering (LKR 300) upgrades come from the spec's worked example; the rest
 * are placeholders for the owner to replace once costing is done. In the real
 * build these live in the options table and are edited from the admin.
 */
export type Option = {
  id: string;
  label: string;
  /** Charge when chosen, unless the product includes it in its base price. */
  price: MinorUnits;
  hint?: string;
};

export type Swatch = Option & { color: string };

export const sizes: Option[] = [
  { id: "10in", label: "10-inch mirror", price: 0, hint: "Our standard plate" },
  { id: "12in", label: "12-inch mirror", price: lkr(600), hint: "More room for flowers" },
];

export const shapes: Option[] = [
  { id: "round", label: "Round", price: 0 },
  { id: "oval", label: "Oval", price: 0 },
  { id: "square", label: "Soft square", price: 0 },
  { id: "heart", label: "Heart", price: lkr(300) },
];
export type ShapeId = "round" | "oval" | "square" | "heart";

export const mirrors: Swatch[] = [
  { id: "silver", label: "Silver mirror", price: 0, color: "#dfe3e6" },
  { id: "gold", label: "Gold mirror", price: lkr(200), color: "#e3cf9f" },
  { id: "rose", label: "Rose gold mirror", price: lkr(200), color: "#e8c3b8" },
];

export const flowers: Option[] = [
  { id: "none", label: "No flowers", price: 0 },
  { id: "pearl-sprays", label: "Pearl sprays", price: 0 },
  { id: "pearl-blooms", label: "Pearlescent blooms", price: 0 },
  { id: "ivory-roses", label: "Ivory roses", price: 0 },
  { id: "burgundy-roses", label: "Burgundy & ivory roses", price: 0 },
  { id: "greenery", label: "Botanical greenery", price: 0 },
  { id: "crystal", label: "Crystal flowers", price: lkr(350) },
  { id: "symbols", label: "Hearts & infinity", price: 0 },
];

export const arrangements: Option[] = [
  { id: "crescent", label: "Crescent", price: 0, hint: "A soft curve along the lower edge" },
  { id: "corners", label: "Two corners", price: 0, hint: "Balanced clusters, top and bottom" },
  { id: "wreath", label: "Full wreath", price: lkr(250), hint: "Flowers all the way round" },
];

export const borders: Option[] = [
  { id: "classic", label: "Classic gold line", price: 0 },
  { id: "lace", label: "Scalloped lace", price: lkr(400) },
  { id: "pearl", label: "Pearl edge", price: lkr(400) },
];

export const holders: Option[] = [
  { id: "boxes", label: "Velvet ring boxes", price: 0 },
  { id: "cushions", label: "Satin cushions", price: 0 },
  { id: "ribbons", label: "Ribbon holders", price: 0 },
  { id: "shell", label: "Shell holder", price: lkr(500) },
];

export const holderColours: Swatch[] = [
  { id: "ivory", label: "Ivory", price: 0, color: "#f4eee2" },
  { id: "white", label: "White", price: 0, color: "#ffffff" },
  { id: "blush", label: "Blush", price: 0, color: "#e6c4bd" },
  { id: "burgundy", label: "Burgundy", price: 0, color: "#702d40" },
  { id: "sage", label: "Sage", price: 0, color: "#a9b59b" },
];

export const letteringStyles: Option[] = [
  { id: "names", label: "Full names", price: 0 },
  { id: "initials", label: "Initials", price: 0 },
];

export const fonts: Option[] = [
  { id: "script", label: "Script", price: 0 },
  { id: "serif", label: "Classic serif", price: 0 },
  { id: "modern", label: "Modern", price: 0 },
];

export const letteringColours: Swatch[] = [
  { id: "espresso", label: "Espresso", price: 0, color: "#302822" },
  { id: "burgundy", label: "Burgundy", price: 0, color: "#702d40" },
  { id: "gold", label: "Gold", price: 0, color: "#a8884c" },
  { id: "white", label: "White", price: 0, color: "#ffffff" },
];

export const letteringFinishes: Option[] = [
  { id: "standard", label: "Standard lettering", price: 0 },
  { id: "mirror", label: "Raised mirror acrylic", price: lkr(300) },
];

export const quotations = [
  { id: "none", label: "No quotation" },
  { id: "q1", label: "Two hearts, one forever" },
  { id: "q2", label: "With this ring, I thee wed" },
  { id: "q3", label: "Forever starts today" },
  { id: "custom", label: "Write my own" },
] as const;

export const religiousWordings = [
  { id: "none", label: "None" },
  { id: "blessing", label: "With God's blessing" },
  { id: "bismillah", label: "Bismillah" },
  { id: "custom", label: "Write my own" },
] as const;

export const extras: Option[] = [
  { id: "giftbox", label: "Keepsake gift box", price: lkr(450) },
  { id: "stand", label: "Display stand", price: lkr(300) },
  { id: "travel", label: "Padded travel case", price: lkr(350) },
];

/** The saved shape of one design. Versioned so old bag items can be migrated. */
export type Configuration = {
  version: 1;
  size: string;
  shape: ShapeId;
  mirror: string;
  flowers: string;
  arrangement: string;
  border: string;
  holder: string;
  holderColour: string;
  letteringStyle: string;
  name1: string;
  name2: string;
  eventDate: string;
  quotation: string;
  customQuotation: string;
  religious: string;
  customReligious: string;
  font: string;
  letteringColour: string;
  finish: string;
  extras: string[];
  instructions: string;
  referenceFile: string;
  requiredDate: string;
};

export const MAX_NAME = 18;
export const MAX_QUOTE = 60;

export function labelOf(list: readonly { id: string; label: string }[], id: string) {
  return list.find((o) => o.id === id)?.label ?? id;
}
