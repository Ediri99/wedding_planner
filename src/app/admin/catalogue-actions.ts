"use server";

import { randomUUID } from "node:crypto";
import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { audit, requireArea, requireRole, type Staff } from "@/lib/admin/auth";
import { districts, type BusinessSettings } from "@/lib/business";
import type { Product } from "@/lib/catalogue";
import { CATALOGUE_TAG, PRODUCT_IMAGE_BUCKET } from "@/lib/catalogue-data";
import { defaultConfiguration, incompatibility } from "@/lib/configure";
import { lkr } from "@/lib/money";
import { optionGroups, type Configuration, type OptionGroup } from "@/lib/options";
import { AppError, db } from "@/lib/supabase/admin";
import { checkUpload } from "@/lib/uploads";
import type { AdminResult } from "./actions";

/**
 * Catalogue and settings changes from the admin (spec sections 13, 38, 40).
 * Every save checks the staff member's role, rejects stale edits with a
 * conflict (optimistic `version`), writes the audit log, and expires the
 * storefront cache so customers see the change straight away.
 */

const fail = (e: unknown): AdminResult => {
  if (e instanceof AppError) return { error: e.message };
  if (e && typeof e === "object" && "digest" in e) throw e; // let redirect() through
  console.error("[admin]", e);
  return { error: "Something went wrong. Please try again." };
};

const text = (form: FormData, key: string, max: number) => String(form.get(key) ?? "").trim().slice(0, max);
const int = (form: FormData, key: string, min: number, max: number, name: string) => {
  const n = Number(form.get(key));
  if (!Number.isInteger(n) || n < min || n > max) throw new AppError(400, `${name} must be a whole number from ${min} to ${max}`);
  return n;
};
const rupees = (form: FormData, key: string, name: string) => {
  const raw = String(form.get(key) ?? "").replace(/,/g, "").trim();
  const n = Number(raw);
  if (raw === "" || !Number.isFinite(n) || n < 0 || n > 10_000_000) throw new AppError(400, `${name} must be an amount in rupees`);
  return lkr(Math.round(n));
};
const slugPattern = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

/** JSON with sorted keys, so stored jsonb (which reorders keys) compares equal. */
const stable = (v: unknown): string =>
  v && typeof v === "object" && !Array.isArray(v)
    ? `{${Object.keys(v)
        .sort()
        .map((k) => `${JSON.stringify(k)}:${stable((v as Record<string, unknown>)[k])}`)
        .join(",")}}`
    : JSON.stringify(v ?? null);

/** Field-level differences for the audit log. */
function diff(before: Record<string, unknown>, after: Record<string, unknown>) {
  const out: Record<string, { from: unknown; to: unknown }> = {};
  for (const k of Object.keys(after)) {
    if (stable(before[k]) !== stable(after[k])) out[k] = { from: before[k] ?? null, to: after[k] };
  }
  return out;
}

function dbError(error: { code?: string; message: string }, what: string): never {
  if (error.code === "23505") throw new AppError(409, `That ${what} is already in use. Choose another.`);
  if (error.code === "23514") throw new AppError(400, `Some ${what} details are not valid. Check the lengths and formats.`);
  console.error("[admin db]", error);
  throw new AppError(500, "Could not save. Please try again.");
}

function stale(): never {
  throw new AppError(409, "Someone else changed this since you opened it. Refresh the page and make your change again.");
}

async function done(staff: Staff, action: string, type: string, id: string | null, changes: object) {
  await audit(staff, action, type, id, changes);
  updateTag(CATALOGUE_TAG);
  refresh();
}

// ---------------------------------------------------------------------------
// Products
// ---------------------------------------------------------------------------

const defaultFields: (keyof Configuration & OptionGroup)[] = [
  "size", "shape", "mirror", "flowers", "arrangement", "border", "holder", "holderColour", "letteringStyle", "font", "letteringColour", "finish",
];

type OptionRow = { group_key: OptionGroup; id: string; active: boolean };

async function readProduct(form: FormData) {
  const { data } = await db().from("option_values").select("group_key, id, active");
  const opts = (data ?? []) as OptionRow[];
  const exists = (g: OptionGroup, id: string) => opts.some((o) => o.group_key === g && o.id === id);
  const activeOpt = (g: OptionGroup, id: string) => opts.some((o) => o.group_key === g && o.id === id && o.active);

  const status = String(form.get("status"));
  if (!["draft", "published", "archived"].includes(status)) throw new AppError(400, "Choose a status");
  const holders = form.getAll("holders").map(String).filter((h) => exists("holder", h));
  const included = form
    .getAll("included")
    .map(String)
    .filter((v) => /^[a-z0-9-]{1,40}$/.test(v));
  const defaults: Partial<Configuration> = {};
  for (const f of defaultFields) {
    const v = String(form.get(`def_${f}`) ?? "");
    if (v && exists(f, v)) (defaults as Record<string, string>)[f] = v;
  }
  if (holders.length && (!defaults.holder || !holders.includes(defaults.holder))) defaults.holder = holders[0];

  const row = {
    code: text(form, "code", 20).toUpperCase(),
    slug: text(form, "slug", 60).toLowerCase(),
    name: text(form, "name", 80),
    collection_id: text(form, "collectionId", 40) || null,
    status,
    base_price_minor: rupees(form, "basePrice", "Base price"),
    price_confirmed: form.get("priceConfirmed") === "on",
    advance_percent: int(form, "advancePercent", 0, 100, "Advance"),
    lead_time_weeks: int(form, "leadTimeWeeks", 1, 26, "Lead time"),
    direction: text(form, "direction", 120),
    description: text(form, "description", 1200),
    highlights: String(form.get("highlights") ?? "")
      .split("\n")
      .map((l) => l.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 8),
    is_concept: form.get("isConcept") === "on",
    holders,
    included: [...new Set(included)],
    defaults,
    seo_title: text(form, "seoTitle", 70) || null,
    seo_description: text(form, "seoDescription", 170) || null,
    sort_order: int(form, "sortOrder", 0, 9999, "Sort order"),
  };

  if (!row.name) throw new AppError(400, "Enter a name");
  if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(row.code)) throw new AppError(400, "Code: capital letters, numbers and dashes, e.g. MDV-009");
  if (!row.slug) row.slug = slugify(row.name);
  if (!slugPattern.test(row.slug)) throw new AppError(400, "Web address: lower-case letters, numbers and single dashes");

  // Publishing needs complete, approved data (spec section 13).
  if (status === "published") {
    const missing: string[] = [];
    if (!row.price_confirmed) missing.push("tick the box to confirm the price is approved");
    if (row.base_price_minor <= 0) missing.push("a base price");
    if (!row.description) missing.push("a description");
    if (!row.collection_id) missing.push("a collection");
    if (row.holders.length === 0) missing.push("at least one ring holder");
    for (const f of defaultFields) {
      const v = defaults[f] as string | undefined;
      if (v && !activeOpt(f, v)) missing.push(`a starting ${f} that is still offered`);
    }
    if (missing.length) throw new AppError(400, `Not ready to publish. Still needed: ${missing.join("; ")}. Or save it as a draft.`);
  }

  // Starting design must be a valid combination (same rules as the studio).
  const probe = { holders: row.holders, name: row.name, defaults } as unknown as Product;
  const config = defaultConfiguration(probe);
  for (const f of ["border", "arrangement", "holder"] as const) {
    const reason = incompatibility(probe, config, f, String(config[f]));
    if (reason && row.holders.length) throw new AppError(400, `Starting design: ${reason.toLowerCase()} (${f})`);
  }
  return row;
}

export async function saveProduct(id: string | null, version: number, form: FormData): Promise<AdminResult> {
  let newId: string | null = null;
  try {
    const staff = await requireArea("catalogue");
    const row = await readProduct(form);
    if (!id) {
      const { data, error } = await db()
        .from("products")
        .insert({ ...row, published_at: row.status === "published" ? new Date().toISOString() : null } as never)
        .select("id")
        .single();
      if (error) dbError(error, "code or web address");
      newId = (data as { id: string }).id;
      await done(staff, "product.create", "product", newId, { code: row.code, name: row.name, price_minor: row.base_price_minor, status: row.status });
    } else {
      const { data: beforeRow } = await db().from("products").select("*").eq("id", id).maybeSingle();
      const before = beforeRow as (typeof row & { version: number; published_at: string | null }) | null;
      if (!before) throw new AppError(404, "Product not found");
      if (before.version !== version) stale();
      // Slugs are stable once a design has been live (spec section 07).
      if (before.published_at && row.slug !== before.slug) {
        throw new AppError(400, "The web address cannot change once the design has been published. Links to it would break.");
      }
      const { data, error } = await db()
        .from("products")
        .update({
          ...row,
          version: version + 1,
          published_at: before.published_at ?? (row.status === "published" ? new Date().toISOString() : null),
        } as never)
        .eq("id", id)
        .eq("version", version)
        .select("id");
      if (error) dbError(error, "code or web address");
      if (!data?.length) stale();
      await done(staff, "product.update", "product", id, diff(before as Record<string, unknown>, row));
    }
  } catch (e) {
    return fail(e);
  }
  if (newId) redirect(`/admin/products/${newId}?created=1`);
  return { ok: true };
}

export async function uploadProductImage(productId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireArea("catalogue");
    const alt = text(form, "alt", 200);
    if (!alt) return { error: "Describe the photo for people using screen readers (alt text)." };
    // Re-encoded as WebP, at most 2000px, with EXIF and location data removed.
    const file = await checkUpload(form.get("file"), { imagesOnly: true, maxSide: 2000, toWebp: true });
    if (!file.ok) return { error: file.error };
    const path = `${productId}/${randomUUID()}.${file.ext}`;
    const { error: upErr } = await db().storage.from(PRODUCT_IMAGE_BUCKET).upload(path, file.bytes, { contentType: file.mime });
    if (upErr) throw new AppError(500, "Could not store the photo");
    const { data: last } = await db()
      .from("product_images")
      .select("sort_order")
      .eq("product_id", productId)
      .order("sort_order", { ascending: false })
      .limit(1);
    const sort = ((last ?? []) as { sort_order: number }[])[0]?.sort_order ?? 0;
    const { data, error } = await db()
      .from("product_images")
      .insert({ product_id: productId, path, alt, width: file.width, height: file.height, sort_order: sort + 1 } as never)
      .select("id")
      .single();
    if (error) {
      await db().storage.from(PRODUCT_IMAGE_BUCKET).remove([path]);
      dbError(error, "photo");
    }
    await done(staff, "product.image_add", "product", productId, { image: (data as { id: string }).id, alt });
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

export async function updateProductImage(imageId: string, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireArea("catalogue");
    const { data: img } = await db().from("product_images").select("id, product_id, path, alt, sort_order").eq("id", imageId).maybeSingle();
    const image = img as { id: string; product_id: string; path: string; alt: string; sort_order: number } | null;
    if (!image) throw new AppError(404, "Photo not found");
    const op = String(form.get("op"));

    if (op === "delete") {
      await db().from("product_images").delete().eq("id", imageId);
      await db().storage.from(PRODUCT_IMAGE_BUCKET).remove([image.path]);
      await done(staff, "product.image_remove", "product", image.product_id, { image: imageId });
      return { ok: true };
    }
    if (op === "up" || op === "down") {
      const { data: all } = await db().from("product_images").select("id, sort_order").eq("product_id", image.product_id).order("sort_order");
      const list = (all ?? []) as { id: string; sort_order: number }[];
      const i = list.findIndex((x) => x.id === imageId);
      const j = op === "up" ? i - 1 : i + 1;
      if (j < 0 || j >= list.length) return { ok: true };
      [list[i], list[j]] = [list[j], list[i]];
      for (const [n, x] of list.entries()) await db().from("product_images").update({ sort_order: n + 1 } as never).eq("id", x.id);
      await done(staff, "product.image_reorder", "product", image.product_id, { image: imageId, op });
      return { ok: true };
    }
    const alt = text(form, "alt", 200);
    if (!alt) return { error: "Alt text cannot be empty" };
    await db().from("product_images").update({ alt } as never).eq("id", imageId);
    await done(staff, "product.image_alt", "product", image.product_id, { image: imageId, alt });
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Collections
// ---------------------------------------------------------------------------

export async function saveCollection(id: string | null, version: number, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireArea("catalogue");
    const row = {
      name: text(form, "name", 80),
      headline: text(form, "headline", 120),
      description: text(form, "description", 600),
      status: form.get("status") === "hidden" ? "hidden" : "published",
      sort_order: int(form, "sortOrder", 0, 9999, "Sort order"),
    };
    if (!row.name) return { error: "Enter a name" };
    if (!id) {
      const slug = text(form, "slug", 60).toLowerCase() || slugify(row.name);
      if (!slugPattern.test(slug)) return { error: "Web address: lower-case letters, numbers and single dashes" };
      const { data, error } = await db().from("collections").insert({ ...row, slug } as never).select("id").single();
      if (error) dbError(error, "web address");
      await done(staff, "collection.create", "collection", (data as { id: string }).id, { slug, ...row });
    } else {
      const { data: b } = await db().from("collections").select("*").eq("id", id).maybeSingle();
      if (!b) throw new AppError(404, "Collection not found");
      const { data, error } = await db()
        .from("collections")
        .update({ ...row, version: version + 1 } as never)
        .eq("id", id)
        .eq("version", version)
        .select("id");
      if (error) dbError(error, "collection");
      if (!data?.length) stale();
      await done(staff, "collection.update", "collection", id, diff(b as Record<string, unknown>, row));
    }
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Materials and options
// ---------------------------------------------------------------------------

export async function saveOption(group: OptionGroup, id: string, version: number, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireArea("catalogue");
    const meta = optionGroups.find((g) => g.key === group);
    if (!meta) throw new AppError(400, "Unknown option group");
    const { data: b } = await db().from("option_values").select("*").eq("group_key", group).eq("id", id).maybeSingle();
    const before = b as { label: string; price_minor: number; active: boolean; version: number } | null;
    if (!before) throw new AppError(404, "Option not found");
    const color = text(form, "color", 7);
    const row = {
      label: text(form, "label", 80),
      price_minor: meta.priced ? rupees(form, "price", "Price") : 0,
      hint: text(form, "hint", 120) || null,
      color: meta.swatch ? color || null : null,
      active: form.get("active") === "on",
      sort_order: int(form, "sortOrder", 0, 999, "Order"),
    };
    if (!row.label) return { error: "Enter a label" };
    if (row.color && !/^#[0-9a-fA-F]{6}$/.test(row.color)) return { error: "Colour must look like #A1B2C3" };
    if (!row.active) {
      if (meta.fallback.includes(id)) return { error: `${before.label} is the studio's starting choice, so it must stay available.` };
      const { data: uses } = await db().from("products").select("name, defaults, holders").neq("status", "archived");
      const blocking = ((uses ?? []) as { name: string; defaults: Record<string, string>; holders: string[] }[]).filter(
        (p) => p.defaults?.[group] === id || (group === "holder" && p.holders.includes(id) && p.holders.length === 1),
      );
      if (blocking.length) {
        return { error: `Still used to start ${blocking.map((p) => p.name).join(", ")}. Change those designs first.` };
      }
    }
    const { data, error } = await db()
      .from("option_values")
      .update({ ...row, version: version + 1 } as never)
      .eq("group_key", group)
      .eq("id", id)
      .eq("version", version)
      .select("id");
    if (error) dbError(error, "option");
    if (!data?.length) stale();
    await done(staff, "option.update", "option", null, { group, id, ...diff(before as unknown as Record<string, unknown>, row) });
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

export async function addOption(group: OptionGroup, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireArea("catalogue");
    const meta = optionGroups.find((g) => g.key === group);
    if (!meta?.addable) throw new AppError(400, "New options in this group need a change to the preview drawing first.");
    const label = text(form, "label", 80);
    if (!label) return { error: "Enter a label" };
    const id = slugify(label);
    if (!id || ["none", "custom"].includes(id)) return { error: "Choose a different label" };
    const color = text(form, "color", 7);
    if (meta.swatch && !/^#[0-9a-fA-F]{6}$/.test(color)) return { error: "Pick a colour" };
    const { data: last } = await db()
      .from("option_values")
      .select("sort_order")
      .eq("group_key", group)
      .order("sort_order", { ascending: false })
      .limit(1);
    const row = {
      group_key: group,
      id,
      label,
      price_minor: meta.priced ? rupees(form, "price", "Price") : 0,
      hint: text(form, "hint", 120) || null,
      color: meta.swatch ? color : null,
      sort_order: (((last ?? []) as { sort_order: number }[])[0]?.sort_order ?? 0) + 1,
    };
    const { error } = await db().from("option_values").insert(row as never);
    if (error) dbError(error, "option name");
    await done(staff, "option.create", "option", null, row);
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Business settings (owner only)
// ---------------------------------------------------------------------------

export async function saveSettings(version: number, form: FormData): Promise<AdminResult> {
  try {
    const staff = await requireRole("owner");
    const { data: b } = await db().from("settings").select("value, version").eq("key", "business").single();
    const before = b as unknown as { value: BusinessSettings; version: number };
    if (before.version !== version) stale();

    const districtFees: BusinessSettings["districtFees"] = {};
    for (const d of districts) {
      const raw = String(form.get(`fee_${d}`) ?? "").trim();
      if (raw !== "") districtFees[d] = rupees(form, `fee_${d}`, `${d} delivery fee`);
    }
    const supportEmail = text(form, "supportEmail", 120);
    const value: BusinessSettings = {
      bank: {
        confirmed: form.get("bankConfirmed") === "on",
        accountName: text(form, "accountName", 120),
        bankName: text(form, "bankName", 120),
        branch: text(form, "branch", 120),
        accountNumber: text(form, "accountNumber", 40),
      },
      deliveryFee: rupees(form, "deliveryFee", "Delivery fee"),
      districtFees,
      pickup: {
        confirmed: form.get("pickupConfirmed") === "on",
        address: text(form, "pickupAddress", 200),
        hours: text(form, "pickupHours", 120),
      },
      quoteValidDays: int(form, "quoteValidDays", 1, 30, "Quote validity"),
      revisionAllowance: int(form, "revisionAllowance", 0, 10, "Revisions"),
      termsVersion: text(form, "termsVersion", 40) || before.value.termsVersion,
      supportEmail,
      supportPhone: text(form, "supportPhone", 30),
      showDrafts: form.get("showDrafts") === "on",
    };
    if (!value.bank.accountName || !value.bank.accountNumber) return { error: "Bank account name and number are required" };
    if (!value.pickup.address) return { error: "Enter the pickup address" };
    const { data, error } = await db()
      .from("settings")
      .update({ value, version: version + 1, updated_by: staff.label } as never)
      .eq("key", "business")
      .eq("version", version)
      .select("key");
    if (error) dbError(error, "settings");
    if (!data?.length) stale();
    // The account number is recorded as changed, without its value.
    const changes = diff(before.value as unknown as Record<string, unknown>, value as unknown as Record<string, unknown>);
    if (changes.bank) changes.bank = { from: "(redacted)", to: "(changed)" };
    await done(staff, "settings.update", "settings", null, changes);
  } catch (e) {
    return fail(e);
  }
  return { ok: true };
}
