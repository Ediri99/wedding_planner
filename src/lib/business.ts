import type { MinorUnits } from "./money";

/**
 * Business settings (spec section 46). The live values are in the `settings`
 * table and edited by the owner at /admin/settings. A value with
 * `confirmed: false` is still a placeholder and is flagged to customers and
 * on the launch checklist.
 */
export type BusinessSettings = {
  bank: { confirmed: boolean; accountName: string; bankName: string; branch: string; accountNumber: string };
  /** Default delivery fee per order, in minor units. */
  deliveryFee: MinorUnits;
  /** Per-district fee overrides, in minor units. Districts not listed use the default. */
  districtFees: Partial<Record<District, MinorUnits>>;
  pickup: { confirmed: boolean; address: string; hours: string };
  /** Days a quotation stays valid. */
  quoteValidDays: number;
  /** Number of proof revisions included in a quote. */
  revisionAllowance: number;
  /** Bump when the terms text changes; each order records the version accepted. */
  termsVersion: string;
  supportEmail: string;
  supportPhone: string;
  /**
   * Pre-launch preview: shows draft designs in the shop so the owner can
   * review them. Turn off at launch, after which only published designs show.
   */
  showDrafts: boolean;
};

export const districts = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota",
  "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara",
  "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
] as const;
export type District = (typeof districts)[number];

/** Delivery fee for a district (the default when the district has no override). */
export function deliveryFeeFor(settings: Pick<BusinessSettings, "deliveryFee" | "districtFees">, district?: string) {
  const override = district ? settings.districtFees[district as District] : undefined;
  return typeof override === "number" ? override : settings.deliveryFee;
}
