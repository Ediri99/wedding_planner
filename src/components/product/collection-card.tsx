import Link from "next/link";
import { ProductImage } from "@/components/plate/product-image";
import type { Collection, Product } from "@/lib/catalogue";
import type { OptionSet } from "@/lib/options";

/** Collection card with a 3:2 image (spec section 41). */
export function CollectionCard({
  collection,
  cover,
  count,
  options,
}: {
  collection: Collection;
  cover: Product;
  count: number;
  options?: OptionSet;
}) {
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="aspect-[3/2] overflow-hidden rounded-lg bg-beige">
        <ProductImage
          product={cover}
          options={options}
          view="wide"
          uid={`col-${collection.slug}`}
          className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
      </div>
      <div>
        <p className="text-eyebrow text-taupe-deep">
          {count} {count === 1 ? "design" : "designs"}
        </p>
        <h3 className="text-[24px]">
          <Link
            href={`/collections/${collection.slug}`}
            className="after:absolute after:inset-0 after:content-[''] hover:underline hover:underline-offset-4"
          >
            {collection.name}
          </Link>
        </h3>
        <p className="text-taupe-deep">{collection.headline}</p>
      </div>
    </article>
  );
}
