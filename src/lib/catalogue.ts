import { lkr, type MinorUnits } from "./money";

/**
 * Preliminary catalogue (spec section 03).
 *
 * These are ILLUSTRATIVE prices only (lower end of the proposed ranges), not
 * approved selling prices. This file is placeholder data for the prototype and
 * will be replaced by the products table in Supabase, managed from the admin.
 */
export type Product = {
  code: string;
  slug: string;
  name: string;
  basePrice: MinorUnits;
  direction: string;
  status: "draft" | "published" | "archived";
  /** Shown until original photography replaces concept imagery. */
  isConcept: boolean;
};

export const products: Product[] = [
  { code: "MDV-001", slug: "la-dentelle", name: "La Dentelle", basePrice: lkr(3490), direction: "Lace, pearls, velvet boxes", status: "draft", isConcept: true },
  { code: "MDV-002", slug: "fleur-de-perle", name: "Fleur de Perle", basePrice: lkr(3490), direction: "Pearlescent flowers, white boxes", status: "draft", isConcept: true },
  { code: "MDV-003", slug: "rouge-damour", name: "Rouge d’Amour", basePrice: lkr(1990), direction: "Burgundy and ivory roses", status: "draft", isConcept: true },
  { code: "MDV-004", slug: "la-perle-royale", name: "La Perle Royale", basePrice: lkr(4490), direction: "Shell holder, pearl embellishments", status: "draft", isConcept: true },
  { code: "MDV-005", slug: "eternite", name: "Éternité", basePrice: lkr(3990), direction: "White and gold, dual slot", status: "draft", isConcept: true },
  { code: "MDV-006", slug: "jardin-secret", name: "Jardin Secret", basePrice: lkr(1990), direction: "Botanical, ribbon holders", status: "draft", isConcept: true },
  { code: "MDV-007", slug: "bijou-royal", name: "Bijou Royal", basePrice: lkr(3490), direction: "Crystal flowers, burgundy boxes", status: "draft", isConcept: true },
  { code: "MDV-008", slug: "lequation-damour", name: "L’Équation d’Amour", basePrice: lkr(3990), direction: "Romantic symbols", status: "draft", isConcept: true },
];
