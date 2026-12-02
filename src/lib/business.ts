import { lkr } from "./money";

/**
 * Business settings the owner has not confirmed yet (spec section 46).
 * Every value marked TBD is a PLACEHOLDER. These move to the settings table
 * and the admin portal in the next stage; until then, change them here.
 */
export const business = {
  /** TBD: owner-approved account details. Shown on the bank transfer page. */
  bank: {
    placeholder: true,
    accountName: "Maison de Vows (TBD)",
    bankName: "Bank name (TBD)",
    branch: "Branch (TBD)",
    accountNumber: "0000 0000 0000",
  },
  /** Delivery fee per order. Spec example LKR 350; zones TBD. */
  deliveryFee: lkr(350),
  /** TBD: pickup address and hours. */
  pickup: { placeholder: true, address: "Pickup address (TBD), Colombo", hours: "By appointment" },
  /** Days a quotation stays valid. Owner to confirm. */
  quoteValidDays: 5,
  /** Number of proof revisions included. Owner to confirm. */
  revisionAllowance: 2,
  /** Bump when the terms text changes; each order records the version accepted. */
  termsVersion: "draft-2026-12-02",
  /** Contact shown to customers. TBD. */
  supportEmail: "hello@maisondevows.lk (TBD)",
  /** Price rules version, snapshotted onto each order. */
  pricingVersion: "prototype-2026-12-02",
} as const;

export const districts = [
  "Ampara", "Anuradhapura", "Badulla", "Batticaloa", "Colombo", "Galle", "Gampaha", "Hambantota",
  "Jaffna", "Kalutara", "Kandy", "Kegalle", "Kilinochchi", "Kurunegala", "Mannar", "Matale", "Matara",
  "Monaragala", "Mullaitivu", "Nuwara Eliya", "Polonnaruwa", "Puttalam", "Ratnapura", "Trincomalee", "Vavuniya",
] as const;
