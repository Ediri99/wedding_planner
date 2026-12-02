import { formatEventDate, namesLine } from "@/lib/configure";
import { defaultOptions, labelOf, type Configuration, type OptionSet } from "@/lib/options";

/** The exact wording on a plate, for proof checklists and order summaries. */
export function wording(c: Configuration, o: OptionSet = defaultOptions): string[] {
  const out: string[] = [];
  if (c.religious === "custom") out.push(c.customReligious);
  else if (c.religious !== "none") out.push(labelOf(o.religious, c.religious));
  if (c.quotation === "custom") out.push(c.customQuotation);
  else if (c.quotation !== "none") out.push(labelOf(o.quotation, c.quotation));
  return out.filter(Boolean);
}

/** Human-readable list of every choice in a design. */
export function designDetails(c: Configuration, o: OptionSet = defaultOptions): { label: string; value: string }[] {
  return [
    { label: "Names", value: namesLine(c) },
    { label: "Event date", value: formatEventDate(c.eventDate) },
    { label: "Wording", value: wording(c, o).join(" / ") || "None" },
    { label: "Size", value: labelOf(o.size, c.size) },
    { label: "Shape", value: labelOf(o.shape, c.shape) },
    { label: "Mirror", value: labelOf(o.mirror, c.mirror) },
    { label: "Flowers", value: `${labelOf(o.flowers, c.flowers)}, ${labelOf(o.arrangement, c.arrangement).toLowerCase()}` },
    { label: "Border", value: labelOf(o.border, c.border) },
    { label: "Ring holders", value: `${labelOf(o.holder, c.holder)}, ${labelOf(o.holderColour, c.holderColour).toLowerCase()}` },
    {
      label: "Lettering",
      value: `${labelOf(o.font, c.font)}, ${labelOf(o.letteringColour, c.letteringColour).toLowerCase()}, ${labelOf(o.finish, c.finish).toLowerCase()}`,
    },
    { label: "Extras", value: c.extras.map((x) => labelOf(o.extras, x)).join(", ") || "None" },
    ...(c.instructions ? [{ label: "Notes", value: c.instructions }] : []),
  ].filter((d) => d.value);
}
