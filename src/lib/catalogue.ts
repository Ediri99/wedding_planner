import { lkr, type MinorUnits } from "./money";
import type { Configuration } from "./options";

/**
 * Preliminary catalogue (spec section 03).
 *
 * These are ILLUSTRATIVE prices only (lower end of the proposed ranges), not
 * approved selling prices. Descriptions and collection copy are draft text for
 * the owner to rewrite. This file is placeholder data for the prototype and
 * will be replaced by the products table in Supabase, managed from the admin.
 */
export type Product = {
  code: string;
  slug: string;
  name: string;
  basePrice: MinorUnits;
  direction: string;
  description: string;
  /** Short spec line shown on the product page, e.g. "10-inch mirror / lace / pearls". */
  highlights: string[];
  collection: string;
  status: "draft" | "published" | "archived";
  /** Shown until original photography replaces concept imagery. */
  isConcept: boolean;
  /** Option ids that are part of this design and so carry no extra charge. */
  included: string[];
  /** Holder types this design can take (spec: per-design compatibility). */
  holders: string[];
  /** Advance rule (percentage of total), set by the owner before publishing. */
  advancePercent: number;
  leadTimeWeeks: number;
  /** The look of the design before the customer changes anything. */
  defaults: Partial<Configuration>;
};

export type Collection = {
  slug: string;
  name: string;
  headline: string;
  description: string;
};

export const collections: Collection[] = [
  {
    slug: "vintage-signature",
    name: "Vintage Signature",
    headline: "A timeless beginning",
    description:
      "Lace, pearls and soft ivory, inspired by heirloom veils and the quiet glamour of a classic church wedding.",
  },
  {
    slug: "romance-in-bloom",
    name: "Romance in Bloom",
    headline: "Gathered like a bridal bouquet",
    description:
      "Roses, greenery and little symbols of love, for couples who want their plate to feel fresh-cut and joyful.",
  },
  {
    slug: "modern-heirloom",
    name: "Modern Heirloom",
    headline: "Clean lines, lasting shine",
    description:
      "Gold mirror, crystal and restrained detail. Elegant enough for a grand ballroom, simple enough to keep for ever.",
  },
];

export const products: Product[] = [
  {
    code: "MDV-001",
    slug: "la-dentelle",
    name: "La Dentelle",
    basePrice: lkr(3490),
    direction: "Lace, pearls, velvet boxes",
    description:
      "A silver mirror framed in scalloped lace, with sprays of pearls and two ivory velvet boxes to hold your rings during the ceremony.",
    highlights: ["10-inch mirror", "Scalloped lace", "Pearl sprays", "Velvet ring boxes"],
    collection: "vintage-signature",
    status: "draft",
    isConcept: true,
    included: ["lace"],
    holders: ["boxes", "cushions", "ribbons"],
    advancePercent: 60,
    leadTimeWeeks: 3,
    defaults: { border: "lace", flowers: "pearl-sprays", arrangement: "crescent", holder: "boxes", holderColour: "ivory" },
  },
  {
    code: "MDV-002",
    slug: "fleur-de-perle",
    name: "Fleur de Perle",
    basePrice: lkr(3490),
    direction: "Pearlescent flowers, white boxes",
    description:
      "Pearlescent blooms circle a bright silver mirror, finished with a pearl edge and crisp white ring boxes.",
    highlights: ["10-inch mirror", "Pearl edge", "Pearlescent blooms", "White ring boxes"],
    collection: "vintage-signature",
    status: "draft",
    isConcept: true,
    included: ["pearl"],
    holders: ["boxes", "cushions", "shell"],
    advancePercent: 60,
    leadTimeWeeks: 3,
    defaults: { border: "pearl", flowers: "pearl-blooms", arrangement: "wreath", holder: "boxes", holderColour: "white" },
  },
  {
    code: "MDV-003",
    slug: "rouge-damour",
    name: "Rouge d’Amour",
    basePrice: lkr(1990),
    direction: "Burgundy and ivory roses",
    description:
      "Deep burgundy and ivory roses gathered on one side of the mirror, with soft satin cushions for the rings.",
    highlights: ["10-inch mirror", "Burgundy & ivory roses", "Satin cushions"],
    collection: "romance-in-bloom",
    status: "draft",
    isConcept: true,
    included: [],
    holders: ["cushions", "boxes", "ribbons"],
    advancePercent: 50,
    leadTimeWeeks: 2,
    defaults: { border: "classic", flowers: "burgundy-roses", arrangement: "crescent", holder: "cushions", holderColour: "ivory", letteringColour: "burgundy" },
  },
  {
    code: "MDV-004",
    slug: "la-perle-royale",
    name: "La Perle Royale",
    basePrice: lkr(4490),
    direction: "Shell holder, pearl embellishments",
    description:
      "An oval gold mirror edged in pearls, with a hand-finished shell that opens to hold both rings.",
    highlights: ["10-inch oval mirror", "Gold mirror", "Pearl edge", "Shell holder"],
    collection: "vintage-signature",
    status: "draft",
    isConcept: true,
    included: ["pearl", "gold", "shell"],
    holders: ["shell", "boxes", "cushions"],
    advancePercent: 60,
    leadTimeWeeks: 4,
    defaults: { shape: "oval", mirror: "gold", border: "pearl", flowers: "pearl-sprays", arrangement: "corners", holder: "shell", holderColour: "ivory" },
  },
  {
    code: "MDV-005",
    slug: "eternite",
    name: "Éternité",
    basePrice: lkr(3990),
    direction: "White and gold, dual slot",
    description:
      "White blooms and a gold mirror in perfect balance, with two matching slots so each ring has its own place.",
    highlights: ["10-inch mirror", "Gold mirror", "Ivory roses", "Dual ring slot"],
    collection: "modern-heirloom",
    status: "draft",
    isConcept: true,
    included: ["gold"],
    holders: ["boxes", "cushions"],
    advancePercent: 60,
    leadTimeWeeks: 3,
    defaults: { mirror: "gold", border: "classic", flowers: "ivory-roses", arrangement: "corners", holder: "boxes", holderColour: "white", letteringColour: "espresso", font: "serif" },
  },
  {
    code: "MDV-006",
    slug: "jardin-secret",
    name: "Jardin Secret",
    basePrice: lkr(1990),
    direction: "Botanical, ribbon holders",
    description:
      "Trailing greenery on a silver mirror, with sage satin ribbons tied to keep the rings safe.",
    highlights: ["10-inch mirror", "Botanical greenery", "Ribbon holders"],
    collection: "romance-in-bloom",
    status: "draft",
    isConcept: true,
    included: [],
    holders: ["ribbons", "cushions"],
    advancePercent: 50,
    leadTimeWeeks: 2,
    defaults: { border: "classic", flowers: "greenery", arrangement: "crescent", holder: "ribbons", holderColour: "sage", font: "serif" },
  },
  {
    code: "MDV-007",
    slug: "bijou-royal",
    name: "Bijou Royal",
    basePrice: lkr(3490),
    direction: "Crystal flowers, burgundy boxes",
    description:
      "Crystal flowers catch the light on a soft square mirror, set off by rich burgundy velvet ring boxes.",
    highlights: ["10-inch soft square mirror", "Crystal flowers", "Burgundy ring boxes"],
    collection: "modern-heirloom",
    status: "draft",
    isConcept: true,
    included: ["crystal"],
    holders: ["boxes", "cushions"],
    advancePercent: 60,
    leadTimeWeeks: 3,
    defaults: { shape: "square", border: "classic", flowers: "crystal", arrangement: "corners", holder: "boxes", holderColour: "burgundy" },
  },
  {
    code: "MDV-008",
    slug: "lequation-damour",
    name: "L’Équation d’Amour",
    basePrice: lkr(3990),
    direction: "Romantic symbols",
    description:
      "A heart-shaped rose gold mirror scattered with little hearts and infinity signs, because one plus one is for ever.",
    highlights: ["10-inch heart mirror", "Rose gold mirror", "Hearts & infinity"],
    collection: "romance-in-bloom",
    status: "draft",
    isConcept: true,
    included: ["heart", "rose"],
    holders: ["cushions", "boxes", "ribbons"],
    advancePercent: 50,
    leadTimeWeeks: 3,
    defaults: { shape: "heart", mirror: "rose", border: "classic", flowers: "symbols", arrangement: "wreath", holder: "cushions", holderColour: "blush", font: "modern" },
  },
];

/**
 * Products a shopper may see. In production this is `status = 'published'`;
 * the prototype shows drafts so the owner can review every design.
 */
export function visibleProducts() {
  return products.filter((p) => p.status !== "archived");
}

export function getProduct(slug: string) {
  return visibleProducts().find((p) => p.slug === slug);
}

export function getCollection(slug: string) {
  return collections.find((c) => c.slug === slug);
}

export function productsIn(collectionSlug: string) {
  return visibleProducts().filter((p) => p.collection === collectionSlug);
}
