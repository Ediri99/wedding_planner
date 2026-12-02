import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ProductImage } from "@/components/plate/product-image";
import { getProduct, visibleProducts, type Product } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";
import type { OptionSet } from "@/lib/options";
import { Studio } from "./studio";

export async function generateStaticParams() {
  return visibleProducts(await getCatalogue()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]/customize">): Promise<Metadata> {
  const { slug } = await params;
  const p = getProduct(await getCatalogue(), slug);
  return p ? { title: `Personalise ${p.name}`, robots: { index: false } } : {};
}

export default function CustomizePage({ params }: PageProps<"/shop/[slug]/customize">) {
  // Params are awaited inside Suspense so navigation can show the shell instantly.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <CustomizeContent params={params} />
    </Suspense>
  );
}

async function CustomizeContent({ params }: { params: PageProps<"/shop/[slug]/customize">["params"] }) {
  const { slug } = await params;
  const cat = await getCatalogue();
  const product = getProduct(cat, slug);
  if (!product) notFound();

  return (
    <div className="container-page py-8 lg:py-12">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Shop", href: "/shop" },
          { label: product.name, href: `/shop/${product.slug}` },
          { label: "Personalise" },
        ]}
      />
      <div className="mb-8 mt-6">
        <p className="text-eyebrow text-taupe-deep">Customization studio</p>
        <h1 className="mt-2">Personalise {product.name}</h1>
      </div>
      <Suspense fallback={<StudioSkeleton product={product} options={cat.options} />}>
        <Studio product={product} options={cat.options} />
      </Suspense>
    </div>
  );
}

/** Keeps the studio's layout while it loads in the browser. */
function StudioSkeleton({ product, options }: { product: Product; options: OptionSet }) {
  return (
    <div className="grid-page gap-y-8" aria-busy="true">
      <div className="col-span-4 lg:col-span-7">
        <div className="aspect-square overflow-hidden rounded-lg bg-beige opacity-70">
          <ProductImage product={product} options={options} view="concept" uid="studio-skeleton" className="h-full w-full" />
        </div>
      </div>
      <div className="col-span-4 flex flex-col gap-4 lg:col-span-5">
        <p className="text-taupe-deep">Loading the studio…</p>
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-16 animate-pulse rounded-md bg-beige" />
        ))}
      </div>
    </div>
  );
}
