import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { CollectionCard } from "@/components/product/collection-card";
import { productsIn } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";

export const metadata: Metadata = {
  title: "Collections",
  description: "Curated ring plate styles: vintage, romantic and modern.",
};

export default async function CollectionsPage() {
  const cat = await getCatalogue();
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Collections" }]} />
      <div className="mb-12 mt-6 max-w-2xl">
        <h1>Collections</h1>
        <p className="mt-4 text-[17px] text-taupe-deep">
          Three moods, each with its own palette and details. Every design can be personalised.
        </p>
      </div>
      <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
        {cat.collections.map((c) => {
          const items = productsIn(cat, c.slug);
          return items[0] ? (
            <CollectionCard key={c.slug} collection={c} cover={items[0]} count={items.length} options={cat.options} />
          ) : null;
        })}
      </div>
    </div>
  );
}
