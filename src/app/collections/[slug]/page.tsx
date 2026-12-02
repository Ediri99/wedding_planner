import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ProductCard } from "@/components/product/product-card";
import { BespokeInvitation } from "@/components/product/bespoke-invitation";
import { ButtonLink } from "@/components/ui/button";
import { getCollection, productsIn, visibleProducts } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";

export async function generateStaticParams() {
  const cat = await getCatalogue();
  return cat.collections.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/collections/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = getCollection(await getCatalogue(), slug);
  return c ? { title: `${c.name} collection`, description: c.description } : {};
}

/** Collection page (spec section 26). */
export default function CollectionPage({ params }: PageProps<"/collections/[slug]">) {
  // Params are awaited inside Suspense so navigation can show the shell instantly.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CollectionContent params={params} />
    </Suspense>
  );
}

async function CollectionContent({ params }: { params: PageProps<"/collections/[slug]">["params"] }) {
  const { slug } = await params;
  const cat = await getCatalogue();
  const collection = getCollection(cat, slug);
  if (!collection) notFound();
  const items = productsIn(cat, slug);
  const related = visibleProducts(cat).filter((p) => p.collection !== slug).slice(0, 3);

  return (
    <>
      <div className="container-page py-10 lg:py-16">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Collections", href: "/collections" },
            { label: collection.name },
          ]}
        />
        <div className="mb-12 mt-6 max-w-2xl">
          <p className="text-eyebrow text-taupe-deep">{collection.name}</p>
          <h1 className="mt-2">{collection.headline}</h1>
          <p className="mt-4 text-[17px] text-taupe-deep">{collection.description}</p>
        </div>

        {items.length === 0 ? (
          <div className="rounded-lg border border-beige bg-white px-6 py-12 text-center">
            <p>New designs for this collection are on their way.</p>
            <ButtonLink href="/shop" className="mt-6">
              Shop all designs
            </ButtonLink>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
            {items.map((p) => (
              <ProductCard key={p.code} product={p} options={cat.options} />
            ))}
          </div>
        )}
      </div>

      <section className="container-page py-12" aria-labelledby="related-heading">
        <h2 id="related-heading" className="mb-8">
          Related designs
        </h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
          {related.map((p) => (
            <ProductCard key={p.code} product={p} options={cat.options} />
          ))}
        </div>
      </section>

      <BespokeInvitation />
    </>
  );
}
