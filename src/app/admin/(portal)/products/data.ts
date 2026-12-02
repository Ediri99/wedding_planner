import "server-only";
import { db } from "@/lib/supabase/admin";
import type { Configuration } from "@/lib/options";

/** A product as the admin edits it (raw columns, including archived ones). */
export type AdminProduct = {
  id: string;
  code: string;
  slug: string;
  name: string;
  base_price_minor: number;
  direction: string;
  description: string;
  highlights: string[];
  collection_id: string | null;
  status: "draft" | "published" | "archived";
  is_concept: boolean;
  included: string[];
  holders: string[];
  advance_percent: number;
  lead_time_weeks: number;
  defaults: Partial<Configuration>;
  seo_title: string | null;
  seo_description: string | null;
  price_confirmed: boolean;
  sort_order: number;
  version: number;
  published_at: string | null;
  updated_at: string;
};

export type AdminImage = { id: string; path: string; alt: string; width: number | null; height: number | null; sort_order: number };

export async function adminCollections() {
  const { data } = await db().from("collections").select("id, slug, name, status").order("sort_order");
  return (data ?? []) as { id: string; slug: string; name: string; status: string }[];
}
