import type { Product } from "@/lib/catalogue";
import { defaultConfiguration } from "@/lib/configure";
import { PlatePreview } from "./plate-preview";

/**
 * Concept image for a product, drawn from its default configuration.
 * Stands in for photography until the owner supplies original images.
 */
export function ProductImage({
  product,
  view = "full",
  className,
  uid,
}: {
  product: Product;
  view?: "full" | "lettering" | "holders" | "detail" | "wide";
  className?: string;
  uid?: string;
}) {
  const viewBoxes = {
    full: "16 -30 368 460",
    lettering: "90 90 220 150",
    holders: "120 200 160 110",
    detail: "0 180 200 200",
    wide: "-80 30 560 373",
  };
  const labels = {
    full: `${product.name} concept illustration`,
    lettering: `${product.name}, close-up of the lettering`,
    holders: `${product.name}, close-up of the ring holders`,
    detail: `${product.name}, close-up of the edge and flowers`,
    wide: `${product.name} concept illustration`,
  };
  return (
    <PlatePreview
      config={defaultConfiguration(product)}
      uid={uid ?? `${product.code}-${view}`}
      label={labels[view]}
      sample
      viewBox={viewBoxes[view]}
      className={className}
    />
  );
}
