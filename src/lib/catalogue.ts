import type { BusinessSettings } from "./business";
import type { MinorUnits } from "./money";
import type { Configuration, OptionSet } from "./options";

/**
 * Catalogue types and lookups (spec sections 03, 13 and 38). The data lives
 * in Supabase and is edited at /admin; `getCatalogue()` in
 * `catalogue-data.ts` loads it on the server. These helpers are pure, so
 * Client Components can use them on the props they are given.
 */
export type ProductPhoto = { url: string; alt: string; width: number | null; height: number | null };

export type Product = {
  id: string;
  code: string;
  slug: string;
  name: string;
  basePrice: MinorUnits;
  direction: string;
  description: string;
  /** Short spec lines shown on the product page, e.g. "10-inch mirror". */
  highlights: string[];
  /** Collection slug. */
  collection: string;
  status: "draft" | "published" | "archived";
  /** Shown until original photography replaces concept imagery. */
  isConcept: boolean;
  /** Option ids that are part of this design and so carry no extra charge. */
  included: string[];
  /** Holder types this design can take (spec: per-design compatibility). */
  holders: string[];
  /** Advance rule (percentage of total). */
  advancePercent: number;
  leadTimeWeeks: number;
  /** The look of the design before the customer changes anything. */
  defaults: Partial<Configuration>;
  /** Original photographs, in display order. Empty until the owner uploads them. */
  photos: ProductPhoto[];
  seoTitle: string | null;
  seoDescription: string | null;
};

export type Collection = {
  id: string;
  slug: string;
  name: string;
  headline: string;
  description: string;
};

export type Catalogue = {
  collections: Collection[];
  /** Every non-archived product, in display order (drafts included; see visibleProducts). */
  products: Product[];
  options: OptionSet;
  settings: BusinessSettings;
  /** Snapshotted onto each order so a later price change is traceable. */
  pricingVersion: string;
};

/**
 * Products a shopper may see and order: published ones, plus drafts while the
 * owner has the pre-launch preview switched on.
 */
export function visibleProducts(cat: Catalogue) {
  return cat.products.filter((p) => p.status === "published" || (cat.settings.showDrafts && p.status === "draft"));
}

export function getProduct(cat: Catalogue, slug: string) {
  return visibleProducts(cat).find((p) => p.slug === slug);
}

export function getCollection(cat: Catalogue, slug: string) {
  return cat.collections.find((c) => c.slug === slug);
}

export function productsIn(cat: Catalogue, collectionSlug: string) {
  return visibleProducts(cat).filter((p) => p.collection === collectionSlug);
}
