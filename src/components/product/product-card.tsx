import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { WishlistToggle } from "@/components/product/wishlist-toggle";
import { ProductImage, showsConcept } from "@/components/plate/product-image";
import { formatLkr } from "@/lib/money";
import type { Product } from "@/lib/catalogue";
import type { OptionSet } from "@/lib/options";

/**
 * Product card: 4:5 image, name, price, concept label and wishlist toggle.
 * The whole card is clickable through a stretched link, and the wishlist
 * button sits above it, so no interactive element is nested in another.
 */
export function ProductCard({ product, options }: { product: Product; options?: OptionSet }) {
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-beige">
        <ProductImage
          product={product}
          options={options}
          className="h-full w-full transition-transform duration-500 group-hover:scale-[1.03]"
        />
        {showsConcept(product) && (
          <Badge tone="concept" className="absolute bottom-3 left-3">
            Concept image
          </Badge>
        )}
        <WishlistToggle productName={product.name} className="absolute right-2 top-2 z-10" />
      </div>
      <div className="flex flex-col gap-0.5">
        <h3 className="text-[20px] lg:text-[22px]">
          <Link
            href={`/shop/${product.slug}`}
            className="after:absolute after:inset-0 after:content-[''] hover:underline hover:underline-offset-4"
          >
            {product.name}
          </Link>
        </h3>
        <p className="text-caption text-taupe-deep">{product.direction}</p>
        <p className="text-label">From {formatLkr(product.basePrice)}</p>
      </div>
    </article>
  );
}
