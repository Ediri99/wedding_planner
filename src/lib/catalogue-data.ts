import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { BusinessSettings } from "@/lib/business";
import type { Catalogue, Collection, Product } from "@/lib/catalogue";
import type { Configuration, Option, OptionGroup, OptionSet } from "@/lib/options";
import { db } from "@/lib/supabase/admin";

/** Every cached catalogue read carries this tag; admin saves expire it. */
export const CATALOGUE_TAG = "catalogue";

export const PRODUCT_IMAGE_BUCKET = "product-images";

export function productImageUrl(path: string) {
  return db().storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(path).data.publicUrl;
}

type ProductRow = {
  id: string;
  code: string;
  slug: string;
  name: string;
  base_price_minor: number;
  direction: string;
  description: string;
  highlights: string[];
  status: Product["status"];
  is_concept: boolean;
  included: string[];
  holders: string[];
  advance_percent: number;
  lead_time_weeks: number;
  defaults: Partial<Configuration>;
  seo_title: string | null;
  seo_description: string | null;
  updated_at: string;
  collection: { slug: string } | null;
  product_images: { path: string; alt: string; width: number | null; height: number | null; sort_order: number }[];
};

type OptionRow = {
  group_key: OptionGroup;
  id: string;
  label: string;
  price_minor: number;
  hint: string | null;
  color: string | null;
  active: boolean;
  updated_at: string;
};

const emptyOptions = (): OptionSet => ({
  size: [], shape: [], mirror: [], flowers: [], arrangement: [], border: [], holder: [], holderColour: [],
  letteringStyle: [], font: [], letteringColour: [], finish: [], quotation: [], religious: [], extras: [],
});

/**
 * The whole storefront catalogue: collections, products with photos, option
 * values and business settings. Cached across requests and expired on every
 * admin save, so the shop shows changes straight away.
 */
export async function getCatalogue(): Promise<Catalogue> {
  "use cache";
  cacheTag(CATALOGUE_TAG);
  cacheLife("hours");

  const [collections, products, options, settings] = await Promise.all([
    db().from("collections").select("id, slug, name, headline, description, updated_at").eq("status", "published").order("sort_order"),
    db()
      .from("products")
      .select(
        "id, code, slug, name, base_price_minor, direction, description, highlights, status, is_concept, included, holders, advance_percent, lead_time_weeks, defaults, seo_title, seo_description, updated_at, collection:collections(slug), product_images(path, alt, width, height, sort_order)",
      )
      .neq("status", "archived")
      .order("sort_order")
      .order("code"),
    db().from("option_values").select("group_key, id, label, price_minor, hint, color, active, updated_at").order("sort_order"),
    db().from("settings").select("value, updated_at").eq("key", "business").single(),
  ]);
  for (const r of [collections, products, options, settings]) {
    if (r.error) throw new Error(`Could not load the catalogue: ${r.error.message}`);
  }

  const optionSet = emptyOptions();
  for (const o of options.data as unknown as OptionRow[]) {
    const opt: Option & { color?: string } = { id: o.id, label: o.label, price: Number(o.price_minor), active: o.active };
    if (o.hint) opt.hint = o.hint;
    if (o.color) opt.color = o.color;
    (optionSet[o.group_key] as Option[]).push(opt);
  }

  const productList: Product[] = (products.data as unknown as ProductRow[]).map((p) => ({
    id: p.id,
    code: p.code,
    slug: p.slug,
    name: p.name,
    basePrice: Number(p.base_price_minor),
    direction: p.direction,
    description: p.description,
    highlights: p.highlights,
    collection: p.collection?.slug ?? "",
    status: p.status,
    isConcept: p.is_concept,
    included: p.included,
    holders: p.holders,
    advancePercent: p.advance_percent,
    leadTimeWeeks: p.lead_time_weeks,
    defaults: p.defaults,
    photos: [...p.product_images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ url: productImageUrl(i.path), alt: i.alt, width: i.width, height: i.height })),
    seoTitle: p.seo_title,
    seoDescription: p.seo_description,
  }));

  // Any change to a price, option or setting moves the version on.
  const stamps = [
    ...(products.data as unknown as ProductRow[]).map((p) => p.updated_at),
    ...(options.data as unknown as OptionRow[]).map((o) => o.updated_at),
    (settings.data as unknown as { updated_at: string }).updated_at,
  ].sort();

  return {
    collections: (collections.data as unknown as (Collection & { updated_at: string })[]).map(
      ({ id, slug, name, headline, description }) => ({ id, slug, name, headline, description }),
    ),
    products: productList,
    options: optionSet,
    settings: (settings.data as unknown as { value: BusinessSettings }).value,
    pricingVersion: `catalogue-${stamps.at(-1) ?? "empty"}`,
  };
}

export async function getSettings(): Promise<BusinessSettings> {
  return (await getCatalogue()).settings;
}
