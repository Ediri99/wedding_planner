import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ProductImage, showsConcept } from "@/components/plate/product-image";
import { ProductCard } from "@/components/product/product-card";
import { WishlistToggle } from "@/components/product/wishlist-toggle";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon } from "@/components/ui/icons";
import { getCollection, getProduct, visibleProducts } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";
import { formatLkr } from "@/lib/money";
import { Gallery } from "./gallery";

export async function generateStaticParams() {
  return visibleProducts(await getCatalogue()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/shop/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = getProduct(await getCatalogue(), slug);
  if (!p) return {};
  return {
    title: p.seoTitle || `${p.name} ring plate`,
    description: p.seoDescription || p.description,
    openGraph: p.photos[0] ? { images: [{ url: p.photos[0].url, alt: p.photos[0].alt }] } : undefined,
  };
}

const sections = [
  {
    title: "Care",
    body: "Wipe the mirror with a soft, dry cloth. Keep it away from direct sun and damp, and store it in its box between ceremonies.",
  },
  {
    title: "Delivery and pickup",
    body: "Islandwide delivery by courier, or pickup by arrangement. The delivery fee for your area is confirmed at checkout, and we dispatch once the balance is settled.",
  },
  {
    title: "About the price",
    body: "Prices are provisional while we finalise costing. Your quotation shows the confirmed price, the advance and the balance before you pay anything.",
  },
];

/** Product details (spec section 27). */
export default function ProductPage({ params }: PageProps<"/shop/[slug]">) {
  // Params are awaited inside Suspense so navigation can show the shell instantly.
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}

async function ProductContent({ params }: { params: PageProps<"/shop/[slug]">["params"] }) {
  const { slug } = await params;
  const cat = await getCatalogue();
  const product = getProduct(cat, slug);
  if (!product) notFound();
  const collection = getCollection(cat, product.collection);
  const related = visibleProducts(cat)
    .filter((p) => p.slug !== slug)
    .sort((a, b) => Number(b.collection === product.collection) - Number(a.collection === product.collection))
    .slice(0, 3);
  const available = product.status !== "archived";

  const labels = {
    full: "Front view",
    lettering: "Lettering detail",
    holders: "Ring holders",
    detail: "Edge and flowers",
  } as const;
  const o = cat.options;
  // Photographs first when the owner has added them; otherwise the concept views.
  const views =
    product.photos.length > 0
      ? product.photos.slice(0, 8).map((ph, i) => ({
          label: ph.alt || `Photo ${i + 1}`,
          image: <ProductImage product={product} photo={i} priority={i === 0} className="h-full w-full" />,
          thumb: <ProductImage product={product} photo={i} className="h-full w-full" />,
          zoom: <ProductImage product={product} photo={i} className="h-full w-full object-contain" />,
        }))
      : (["full", "lettering", "holders", "detail"] as const).map((view) => ({
          label: labels[view],
          image: <ProductImage product={product} options={o} view={view} uid={`${product.code}-${view}-main`} className="h-full w-full" />,
          thumb: <ProductImage product={product} options={o} view={view} uid={`${product.code}-${view}-thumb`} className="h-full w-full" />,
          zoom: <ProductImage product={product} options={o} view={view} uid={`${product.code}-${view}-zoom`} className="h-full w-full" />,
        }));

  return (
    <>
      <div className="container-page py-8 lg:py-12">
        <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Shop", href: "/shop" }, { label: product.name }]} />
        <div className="grid-page mt-6 gap-y-10">
          <div className="col-span-4 lg:col-span-7">
            <Gallery views={views} name={product.name} />
            {showsConcept(product) && (
              <p className="mt-3 text-caption text-taupe-deep">
                Concept illustration. Photographs of the finished plate will replace it; each piece is
                handmade, so colours and details vary slightly.
              </p>
            )}
          </div>

          <div className="col-span-4 flex flex-col gap-6 lg:col-span-5">
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {collection && <Badge>{collection.name}</Badge>}
                {showsConcept(product) && <Badge tone="concept">Concept image</Badge>}
              </div>
              <h1 className="mt-2">{product.name}</h1>
              <p className="text-caption text-taupe-deep">{product.code}</p>
            </div>

            <div>
              <p className="font-serif text-[30px] leading-tight">{formatLkr(product.basePrice)}</p>
              <p className="text-caption text-taupe-deep">
                Base price. Options, delivery and any rush fee are added in your quotation.
              </p>
            </div>

            <p className="text-[17px]">{product.description}</p>

            <ul className="flex flex-wrap gap-2" aria-label="Included in this design">
              {product.highlights.map((h) => (
                <li key={h} className="rounded-full border border-beige bg-white px-3 py-1 text-caption">
                  {h}
                </li>
              ))}
            </ul>

            <dl className="grid grid-cols-2 gap-4 border-y border-beige py-5 text-[15px]">
              <div>
                <dt className="text-caption text-taupe-deep">Lead time</dt>
                <dd>About {product.leadTimeWeeks} weeks, subject to confirmation</dd>
              </div>
              <div>
                <dt className="text-caption text-taupe-deep">Advance</dt>
                <dd>{product.advancePercent}% once we confirm your date</dd>
              </div>
            </dl>

            <div className="flex items-start gap-3">
              {available ? (
                <ButtonLink href={`/shop/${product.slug}/customize`} size="lg" className="flex-1">
                  Customize &amp; pre-order
                </ButtonLink>
              ) : (
                <p className="flex-1 rounded-md bg-beige px-4 py-3 text-label">This design is no longer available.</p>
              )}
              <WishlistToggle productName={product.name} className="h-12 w-12 border border-beige" />
            </div>
            <p className="text-caption text-taupe-deep">
              A pre-order is a request, not a booking. We check your date and our capacity before asking
              for any payment.
            </p>

            <div className="divide-y divide-beige border-y border-beige">
              {sections.map((s) => (
                <details key={s.title} className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between py-3 text-label">
                    {s.title}
                    <ChevronDownIcon className="transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pb-4 text-taupe-deep">{s.body}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className="container-page py-12" aria-labelledby="related-heading">
        <h2 id="related-heading" className="mb-8">
          You may also love
        </h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
          {related.map((p) => (
            <ProductCard key={p.code} product={p} options={o} />
          ))}
        </div>
      </section>
    </>
  );
}
