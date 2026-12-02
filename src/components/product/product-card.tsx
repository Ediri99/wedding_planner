import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { WishlistToggle } from "@/components/product/wishlist-toggle";
import { formatLkr } from "@/lib/money";
import type { Product } from "@/lib/catalogue";

/**
 * Product card: 4:5 image, name, price, concept label and wishlist toggle.
 * The whole card is clickable through a stretched link, and the wishlist
 * button sits above it, so no interactive element is nested in another.
 */
export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="group relative flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-beige">
        <ImagePlaceholder name={product.name} />
        {product.isConcept && (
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

/** Soft illustrated stand-in until real photography is supplied. */
function ImagePlaceholder({ name }: { name: string }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center bg-gradient-to-b from-beige to-[#e4d9c8] transition-transform duration-500 group-hover:scale-[1.02]"
      role="img"
      aria-label={`Placeholder image for ${name}`}
    >
      <svg viewBox="0 0 100 100" className="w-1/2 opacity-70" aria-hidden="true">
        <circle cx="50" cy="50" r="38" fill="#faf8f3" stroke="#b89a60" strokeWidth="0.75" />
        <circle cx="50" cy="50" r="32" fill="none" stroke="#b89a60" strokeWidth="0.4" strokeDasharray="1 2" />
        <circle cx="42" cy="54" r="6" fill="none" stroke="#8a796b" strokeWidth="1" />
        <circle cx="58" cy="54" r="6" fill="none" stroke="#8a796b" strokeWidth="1" />
      </svg>
    </div>
  );
}
