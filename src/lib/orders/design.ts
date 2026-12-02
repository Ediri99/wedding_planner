import { formatEventDate, namesLine } from "@/lib/configure";
import {
  arrangements,
  borders,
  extras,
  flowers,
  fonts,
  holderColours,
  holders,
  labelOf,
  letteringColours,
  letteringFinishes,
  mirrors,
  quotations,
  religiousWordings,
  shapes,
  sizes,
  type Configuration,
} from "@/lib/options";

/** The exact wording on a plate, for proof checklists and order summaries. */
export function wording(c: Configuration): string[] {
  const out: string[] = [];
  if (c.religious === "custom") out.push(c.customReligious);
  else if (c.religious !== "none") out.push(labelOf(religiousWordings, c.religious));
  if (c.quotation === "custom") out.push(c.customQuotation);
  else if (c.quotation !== "none") out.push(labelOf(quotations, c.quotation));
  return out.filter(Boolean);
}

/** Human-readable list of every choice in a design. */
export function designDetails(c: Configuration): { label: string; value: string }[] {
  return [
    { label: "Names", value: namesLine(c) },
    { label: "Event date", value: formatEventDate(c.eventDate) },
    { label: "Wording", value: wording(c).join(" / ") || "None" },
    { label: "Size", value: labelOf(sizes, c.size) },
    { label: "Shape", value: labelOf(shapes, c.shape) },
    { label: "Mirror", value: labelOf(mirrors, c.mirror) },
    { label: "Flowers", value: `${labelOf(flowers, c.flowers)}, ${labelOf(arrangements, c.arrangement).toLowerCase()}` },
    { label: "Border", value: labelOf(borders, c.border) },
    { label: "Ring holders", value: `${labelOf(holders, c.holder)}, ${labelOf(holderColours, c.holderColour).toLowerCase()}` },
    {
      label: "Lettering",
      value: `${labelOf(fonts, c.font)}, ${labelOf(letteringColours, c.letteringColour).toLowerCase()}, ${labelOf(letteringFinishes, c.finish).toLowerCase()}`,
    },
    { label: "Extras", value: c.extras.map((x) => labelOf(extras, x)).join(", ") || "None" },
    ...(c.instructions ? [{ label: "Notes", value: c.instructions }] : []),
  ].filter((d) => d.value);
}
