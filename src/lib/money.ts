/**
 * Money is stored as integer LKR minor units (cents), per spec section 10.
 * LKR 3,490 is stored as 349000.
 */
export type MinorUnits = number;

export const lkr = (rupees: number): MinorUnits => Math.round(rupees * 100);

const formatter = new Intl.NumberFormat("en-LK", {
  maximumFractionDigits: 0,
});

/** Formats minor units as "LKR 3,490". */
export function formatLkr(minor: MinorUnits): string {
  if (!Number.isInteger(minor)) {
    throw new Error("Money must be integer minor units");
  }
  return `LKR ${formatter.format(minor / 100)}`;
}
