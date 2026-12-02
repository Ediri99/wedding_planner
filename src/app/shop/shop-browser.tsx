"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { ProductCard } from "@/components/product/product-card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { FilterIcon, SearchIcon } from "@/components/ui/icons";
import type { Collection, Product } from "@/lib/catalogue";
import type { OptionSet } from "@/lib/options";
import { lkr } from "@/lib/money";

const PAGE = 6;

const priceBands = [
  { id: "under-2500", label: "Under LKR 2,500", test: (p: number) => p < lkr(2500) },
  { id: "2500-4000", label: "LKR 2,500 to 4,000", test: (p: number) => p >= lkr(2500) && p <= lkr(4000) },
  { id: "over-4000", label: "Over LKR 4,000", test: (p: number) => p > lkr(4000) },
];

const sorts = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price, low to high" },
  { id: "price-desc", label: "Price, high to low" },
  { id: "name", label: "Name, A to Z" },
];

/**
 * Product listing (spec section 25). Search, filters and sort live in the
 * URL so a filtered view can be shared or bookmarked.
 */
export function ShopBrowser({
  products,
  collections,
  options,
}: {
  products: Product[];
  collections: Collection[];
  options: OptionSet;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [, startTransition] = useTransition();
  const [drawer, setDrawer] = useState(false);

  const q = params.get("q") ?? "";
  const picked = params.getAll("collection");
  const band = params.get("price") ?? "";
  const sort = params.get("sort") ?? "featured";
  const shown = Number(params.get("show") ?? PAGE);

  function update(mutate: (p: URLSearchParams) => void) {
    const next = new URLSearchParams(params.toString());
    mutate(next);
    next.delete("show");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const needle = q.trim().toLowerCase();
  let results = products.filter(
    (p) =>
      (!needle ||
        p.name.toLowerCase().includes(needle) ||
        p.direction.toLowerCase().includes(needle) ||
        p.code.toLowerCase().includes(needle)) &&
      (picked.length === 0 || picked.includes(p.collection)) &&
      (!band || priceBands.find((b) => b.id === band)?.test(p.basePrice)),
  );
  if (sort === "price-asc") results = [...results].sort((a, b) => a.basePrice - b.basePrice);
  if (sort === "price-desc") results = [...results].sort((a, b) => b.basePrice - a.basePrice);
  if (sort === "name") results = [...results].sort((a, b) => a.name.localeCompare(b.name));

  const activeCount = picked.length + (band ? 1 : 0) + (needle ? 1 : 0);
  const clear = () => startTransition(() => router.replace(pathname, { scroll: false }));

  const filters = (
    <div className="flex flex-col gap-8">
      <fieldset>
        <legend className="text-eyebrow mb-3 text-taupe-deep">Collection</legend>
        <ul className="flex flex-col gap-1">
          {collections.map((c) => (
            <li key={c.slug}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  className="h-5 w-5 accent-espresso"
                  checked={picked.includes(c.slug)}
                  onChange={(e) =>
                    update((p) => {
                      const rest = p.getAll("collection").filter((s) => s !== c.slug);
                      p.delete("collection");
                      for (const s of e.target.checked ? [...rest, c.slug] : rest) p.append("collection", s);
                    })
                  }
                />
                {c.name}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset>
        <legend className="text-eyebrow mb-3 text-taupe-deep">Base price</legend>
        <ul className="flex flex-col gap-1">
          {[{ id: "", label: "Any price" }, ...priceBands].map((b) => (
            <li key={b.id || "any"}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="price"
                  className="h-5 w-5 accent-espresso"
                  checked={band === b.id}
                  onChange={() => update((p) => (b.id ? p.set("price", b.id) : p.delete("price")))}
                />
                {b.label}
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  );

  return (
    <div className="grid-page gap-y-8">
      <aside className="hidden lg:col-span-3 lg:block" aria-label="Filters">
        {filters}
        {activeCount > 0 && (
          <Button variant="text" className="mt-6" onClick={clear}>
            Clear all filters
          </Button>
        )}
      </aside>

      <div className="col-span-4 lg:col-span-9">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end">
          <form
            role="search"
            className="flex-1"
            onSubmit={(e) => {
              e.preventDefault();
              const value = String(new FormData(e.currentTarget).get("q") ?? "");
              update((p) => (value ? p.set("q", value) : p.delete("q")));
            }}
          >
            <label htmlFor="shop-search" className="text-label">
              Search designs
            </label>
            <div className="mt-1.5 flex">
              <input
                id="shop-search"
                name="q"
                type="search"
                defaultValue={q}
                key={q}
                placeholder="Try “pearl” or “roses”"
                className="h-12 w-full rounded-l-md border border-r-0 border-taupe bg-white px-4 placeholder:text-taupe-deep"
              />
              <button
                type="submit"
                aria-label="Search"
                className="flex h-12 w-12 items-center justify-center rounded-r-md bg-espresso text-white hover:bg-espresso-hover"
              >
                <SearchIcon />
              </button>
            </div>
          </form>
          <div className="flex gap-3">
            <Button variant="secondary" className="h-12 lg:hidden" onClick={() => setDrawer(true)}>
              <FilterIcon /> Filters{activeCount > 0 && ` (${activeCount})`}
            </Button>
            <div>
              <label htmlFor="shop-sort" className="text-label">
                Sort by
              </label>
              <select
                id="shop-sort"
                value={sort}
                onChange={(e) => update((p) => (e.target.value === "featured" ? p.delete("sort") : p.set("sort", e.target.value)))}
                className="mt-1.5 block h-12 rounded-md border border-taupe bg-white px-3"
              >
                {sorts.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <p className="mb-6 text-caption text-taupe-deep" role="status">
          {results.length} {results.length === 1 ? "design" : "designs"}
          {activeCount > 0 && (
            <>
              {" "}
              ·{" "}
              <button type="button" onClick={clear} className="text-burgundy underline underline-offset-4">
                Clear filters
              </button>
            </>
          )}
        </p>

        {results.length === 0 ? (
          <div className="rounded-lg border border-beige bg-white px-6 py-12 text-center">
            <h2 style={{ fontSize: "var(--text-h4)" }}>No designs match those filters</h2>
            <p className="mt-2 text-taupe-deep">Try removing a filter, or tell us what you have in mind.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button onClick={clear}>Show all designs</Button>
              <ButtonLink href="/bespoke" variant="secondary">
                Request a bespoke plate
              </ButtonLink>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
              {results.slice(0, shown).map((p) => (
                <ProductCard key={p.code} product={p} options={options} />
              ))}
            </div>
            {results.length > shown && (
              <div className="mt-12 flex flex-col items-center gap-2">
                <p className="text-caption text-taupe-deep">
                  Showing {shown} of {results.length}
                </p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    const next = new URLSearchParams(params.toString());
                    next.set("show", String(shown + PAGE));
                    router.replace(`${pathname}?${next}`, { scroll: false });
                  }}
                >
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <Drawer
        open={drawer}
        onClose={() => setDrawer(false)}
        title="Filters"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={clear}>
              Clear
            </Button>
            <Button className="flex-1" onClick={() => setDrawer(false)}>
              Show {results.length} {results.length === 1 ? "design" : "designs"}
            </Button>
          </div>
        }
      >
        {filters}
      </Drawer>
    </div>
  );
}
