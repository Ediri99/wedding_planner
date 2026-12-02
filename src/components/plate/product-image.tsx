import type { Product } from "@/lib/catalogue";
import { defaultConfiguration } from "@/lib/configure";
import type { OptionSet } from "@/lib/options";
import { PlatePreview } from "./plate-preview";

const viewBoxes = {
  full: "16 -30 368 460",
  concept: "16 -30 368 460",
  lettering: "90 90 220 150",
  holders: "120 200 160 110",
  detail: "0 180 200 200",
  wide: "-80 30 560 373",
};

/** True when the product's image is a drawing, not a photograph. */
export const showsConcept = (product: Product) => product.isConcept || product.photos.length === 0;

/**
 * A product's image. Uses the owner's photograph when there is one (full
 * and wide views); otherwise draws the concept illustration from the
 * design's default configuration.
 */
export function ProductImage({
  product,
  options,
  view = "full",
  photo = 0,
  priority = false,
  className,
  uid,
}: {
  product: Product;
  /** Live option colours and wording; the original values are used when omitted. */
  options?: OptionSet;
  /** "concept" always draws the illustration. */
  view?: keyof typeof viewBoxes;
  /** Which photograph, for galleries. */
  photo?: number;
  priority?: boolean;
  className?: string;
  uid?: string;
}) {
  const image = (view === "full" || view === "wide") && product.photos[photo];
  if (image) {
    return (
      // Photos are already resized and re-encoded on upload, so a plain img is enough.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image.url}
        alt={image.alt}
        width={image.width ?? undefined}
        height={image.height ?? undefined}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        className={`object-cover ${className ?? ""}`}
      />
    );
  }
  const labels = {
    full: `${product.name} concept illustration`,
    concept: `${product.name} concept illustration`,
    lettering: `${product.name}, close-up of the lettering`,
    holders: `${product.name}, close-up of the ring holders`,
    detail: `${product.name}, close-up of the edge and flowers`,
    wide: `${product.name} concept illustration`,
  };
  return (
    <PlatePreview
      config={defaultConfiguration(product)}
      options={options}
      uid={uid ?? `${product.code}-${view}`}
      label={labels[view]}
      sample
      viewBox={viewBoxes[view]}
      className={className}
    />
  );
}
