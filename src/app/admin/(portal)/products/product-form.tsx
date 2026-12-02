"use client";

import { formatLkr } from "@/lib/money";
import { optionGroups, type OptionGroup, type OptionSet } from "@/lib/options";
import { ActionForm } from "../../action-form";
import { saveProduct } from "../../catalogue-actions";
import { check, input, label, textarea } from "../../ui";
import type { AdminProduct } from "./data";

const startGroups: OptionGroup[] = [
  "size", "shape", "mirror", "flowers", "arrangement", "border", "holder", "holderColour", "letteringStyle", "font", "letteringColour", "finish",
];

/**
 * Product editor (spec section 38). Publishing is checked on the server:
 * it needs an approved price, a description, a collection and ring holders.
 * Saving over someone else's newer edit is refused (stale version).
 */
export function ProductForm({
  product,
  collections,
  options,
}: {
  product: AdminProduct | null;
  collections: { id: string; name: string; status: string }[];
  options: OptionSet;
}) {
  const p = product;
  const groupLabel = (g: OptionGroup) => optionGroups.find((x) => x.key === g)?.label ?? g;
  const chargeable = optionGroups.filter((g) => g.priced).map((g) => ({ ...g, list: options[g.key].filter((o) => o.price > 0) }));
  const locked = Boolean(p?.published_at);

  return (
    <ActionForm
      key={p?.version ?? "new"}
      action={saveProduct.bind(null, p?.id ?? null, p?.version ?? 0)}
      submit={p ? "Save product" : "Create product"}
      resetOnSuccess={false}
      confirmIf={(f) =>
        f.get("status") === "archived" && p?.status !== "archived"
          ? "Archive this design? It disappears from the shop. Existing orders are not affected."
          : f.get("status") === "published" && p?.status !== "published"
            ? "Publish this design? Customers will be able to order it at this price."
            : null
      }
      className="flex flex-col gap-6"
    >
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-2 text-label">Basics</legend>
        <label className={label}>
          Name
          <input name="name" required maxLength={80} defaultValue={p?.name} className={input} />
        </label>
        <label className={label}>
          Product code
          <input name="code" required maxLength={20} defaultValue={p?.code} placeholder="MDV-009" className={input} />
        </label>
        <label className={label}>
          Web address (shop/…)
          <input
            name="slug"
            maxLength={60}
            defaultValue={p?.slug}
            readOnly={locked}
            placeholder="made from the name if left empty"
            className={`${input} ${locked ? "bg-beige/50" : ""}`}
            aria-describedby="slug-help"
          />
          <span id="slug-help" className="text-taupe-deep">
            {locked ? "Fixed once published, so links keep working." : "Lower-case letters, numbers and dashes."}
          </span>
        </label>
        <label className={label}>
          Collection
          <select name="collectionId" defaultValue={p?.collection_id ?? ""} className={input}>
            <option value="">None</option>
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.status === "hidden" ? " (hidden)" : ""}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Status
          <select name="status" defaultValue={p?.status ?? "draft"} className={input}>
            <option value="draft">Draft (not for sale; shown only in pre-launch preview)</option>
            <option value="published">Published</option>
            <option value="archived">Archived (hidden)</option>
          </select>
        </label>
        <label className={label}>
          Display order
          <input name="sortOrder" type="number" min={0} max={9999} defaultValue={p?.sort_order ?? 100} className={input} />
        </label>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-label">Price and rules</legend>
        <label className={label}>
          Base price (LKR)
          <input name="basePrice" type="number" min={0} step={1} required defaultValue={p ? p.base_price_minor / 100 : ""} className={input} />
        </label>
        <label className={label}>
          Advance (%)
          <input name="advancePercent" type="number" min={0} max={100} required defaultValue={p?.advance_percent ?? 50} className={input} />
        </label>
        <label className={label}>
          Lead time (weeks)
          <input name="leadTimeWeeks" type="number" min={1} max={26} required defaultValue={p?.lead_time_weeks ?? 3} className={input} />
        </label>
        <label className={`${check} sm:col-span-3`}>
          <input type="checkbox" name="priceConfirmed" defaultChecked={p?.price_confirmed} /> The owner has approved this price after
          costing (needed to publish)
        </label>
      </fieldset>

      <fieldset className="flex flex-col gap-4">
        <legend className="mb-2 text-label">Words</legend>
        <label className={label}>
          Short line under the name
          <input name="direction" maxLength={120} defaultValue={p?.direction} placeholder="Lace, pearls, velvet boxes" className={input} />
        </label>
        <label className={label}>
          Description
          <textarea name="description" rows={4} maxLength={1200} defaultValue={p?.description} className={textarea} />
        </label>
        <label className={label}>
          Highlights (one per line, up to 8)
          <textarea name="highlights" rows={4} defaultValue={p?.highlights.join("\n")} className={textarea} />
        </label>
        <label className={check}>
          <input type="checkbox" name="isConcept" defaultChecked={p?.is_concept ?? true} /> Label images as concept images (untick once photos
          show the real finished plate)
        </label>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-label">Ring holders this design can take</legend>
        <div className="flex flex-wrap gap-4">
          {options.holder.map((h) => (
            <label key={h.id} className={check}>
              <input type="checkbox" name="holders" value={h.id} defaultChecked={p?.holders.includes(h.id)} />
              {h.label}
              {h.active === false && " (hidden)"}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-label">Starting design</legend>
        <p className="mb-3 text-caption text-taupe-deep">What customers see first in the studio, and the concept image.</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {startGroups.map((g) => (
            <label key={g} className={label}>
              {groupLabel(g)}
              <select name={`def_${g}`} defaultValue={(p?.defaults as Record<string, string> | undefined)?.[g] ?? ""} className={input}>
                <option value="">Studio default</option>
                {options[g].map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                    {o.active === false ? " (hidden)" : ""}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-label">Included in the base price</legend>
        <p className="mb-3 text-caption text-taupe-deep">Ticked options carry no extra charge on this design.</p>
        <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {chargeable
            .filter((g) => g.list.length > 0)
            .map((g) => (
              <div key={g.key}>
                <p className="text-caption text-taupe-deep">{g.label}</p>
                {g.list.map((o) => (
                  <label key={o.id} className={check}>
                    <input type="checkbox" name="included" value={o.id} defaultChecked={p?.included.includes(o.id)} />
                    {o.label} <span className="text-caption text-taupe-deep">+{formatLkr(o.price)}</span>
                  </label>
                ))}
              </div>
            ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 text-label">Search engines (optional)</legend>
        <label className={label}>
          Page title (up to 70 characters)
          <input name="seoTitle" maxLength={70} defaultValue={p?.seo_title ?? ""} className={input} />
        </label>
        <label className={label}>
          Description (up to 170 characters)
          <textarea name="seoDescription" maxLength={170} rows={2} defaultValue={p?.seo_description ?? ""} className={textarea} />
        </label>
      </fieldset>
    </ActionForm>
  );
}
