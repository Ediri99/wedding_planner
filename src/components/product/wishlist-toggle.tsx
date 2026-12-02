"use client";

import { useState } from "react";
import { HeartIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/** Local-only for now; persisted to the wishlist table in a later step. */
export function WishlistToggle({
  productName,
  className,
}: {
  productName: string;
  className?: string;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      onClick={() => setSaved((s) => !s)}
      className={cn(
        "flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-espresso shadow-soft transition-colors hover:bg-white",
        className,
      )}
    >
      <HeartIcon fill={saved ? "var(--color-burgundy)" : "none"} stroke={saved ? "var(--color-burgundy)" : "currentColor"} />
    </button>
  );
}
