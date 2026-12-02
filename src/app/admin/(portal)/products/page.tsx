import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { productImageUrl } from "@/lib/catalogue-data";
import { formatLkr } from "@/lib/money";
import { db } from "@/lib/supabase/admin";
import { Empty, Filters, PageHeader, Skeleton, input } from "../../ui";

export const metadata: Metadata = { title: "Products" };

/** Product management (spec section 38): search, status filter, price and readiness at a glance. */
export default function ProductsPage(props: PageProps<"/admin/products">) {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <Products searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Products({ searchParams }: { searchParams: PageProps<"/admin/products">["searchParams"] }) {
  await requireStaffPage("catalogue");
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "active";
  const search = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 60) : "";
  let q = db()
    .from("products")
    .select("id, code, name, status, base_price_minor, price_confirmed, is_concept, advance_percent, lead_time_weeks, collection:collections(name), product_images(path, sort_order)")
    .order("sort_order")
    .order("code");
  if (status === "active") q = q.neq("status", "archived");
  else if (status !== "all") q = q.eq("status", status);
  const { data } = await q;
  const rows = ((data ?? []) as unknown as {
    id: string;
    code: string;
    name: string;
    status: "draft" | "published" | "archived";
    base_price_minor: number;
    price_confirmed: boolean;
    is_concept: boolean;
    advance_percent: number;
    lead_time_weeks: number;
    collection: { name: string } | null;
    product_images: { path: string; sort_order: number }[];
  }[]).filter((r) => !search || r.name.toLowerCase().includes(search) || r.code.toLowerCase().includes(search));

  return (
    <>
      <PageHeader
        title="Products"
        intro="Prices here are the base price before options. Changing a price never changes an order already placed."
        actions={
          <Link href="/admin/products/new" className="rounded-md bg-espresso px-4 py-2.5 text-label text-white">
            Add product
          </Link>
        }
      />
      <form className="mb-4 flex max-w-md gap-2" role="search">
        <input type="hidden" name="status" value={status} />
        <label htmlFor="product-search" className="sr-only">
          Search products
        </label>
        <input id="product-search" name="q" defaultValue={search} placeholder="Name or code" className={input} />
        <button className="h-11 shrink-0 rounded-md bg-espresso px-4 text-label text-white">Search</button>
      </form>
      <Filters
        current={status}
        items={[
          ["active", "Live and drafts"],
          ["published", "Published"],
          ["draft", "Drafts"],
          ["archived", "Archived"],
          ["all", "All"],
        ].map(([key, label]) => ({ key, label, href: `/admin/products?status=${key}${search ? `&q=${encodeURIComponent(search)}` : ""}` }))}
      />
      {rows.length === 0 ? (
        <Empty action={{ href: "/admin/products/new", label: "Add a product" }}>No products match.</Empty>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {rows.map((p) => {
            const photo = [...p.product_images].sort((a, b) => a.sort_order - b.sort_order)[0];
            return (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className="flex gap-4 rounded-lg border border-beige bg-white p-3 hover:border-taupe">
                  <span className="flex h-20 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-beige text-caption text-taupe-deep">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={productImageUrl(photo.path)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      "No photo"
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1 text-[15px]">
                    <span className="font-semibold">
                      {p.code} {p.name}
                    </span>
                    <span className="text-caption text-taupe-deep">
                      {p.collection?.name ?? "No collection"} · {p.advance_percent}% advance · {p.lead_time_weeks} weeks
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-label">{formatLkr(p.base_price_minor)}</span>
                      <Badge tone={p.status === "published" ? "success" : p.status === "archived" ? "neutral" : "warning"}>{p.status}</Badge>
                      {!p.price_confirmed && <Badge tone="error">price not approved</Badge>}
                      {p.is_concept && <Badge tone="concept">concept image</Badge>}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
