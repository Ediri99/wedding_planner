import { cn } from "@/lib/cn";
import { site } from "@/lib/site";

/**
 * Overlapping M and V monogram with a restrained champagne accent
 * (spec section 04). Placeholder until the final logo package is approved.
 */
export function Monogram({ className, title }: { className?: string; title?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("h-10 w-10", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <circle cx="24" cy="24" r="22.5" fill="none" stroke="var(--color-gold)" strokeWidth="1" />
      <text
        x="20"
        y="31"
        textAnchor="middle"
        fontFamily="var(--font-serif)"
        fontSize="22"
        fontWeight="500"
        fill="var(--color-espresso)"
      >
        M
      </text>
      <text
        x="29"
        y="33"
        textAnchor="middle"
        fontFamily="var(--font-serif)"
        fontSize="22"
        fontStyle="italic"
        fontWeight="500"
        fill="var(--color-gold)"
      >
        V
      </text>
    </svg>
  );
}

/** Primary wordmark: spaced uppercase serif, min width 140px. */
export function Wordmark({
  withTagline = false,
  className,
}: {
  withTagline?: boolean;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex min-w-[140px] flex-col items-center leading-none", className)}>
      <span className="font-serif text-[18px] font-medium uppercase tracking-[0.28em] lg:text-[22px]">
        {site.name}
      </span>
      {withTagline && (
        <span className="mt-2 font-serif text-[15px] italic text-taupe-deep">{site.tagline}</span>
      )}
    </span>
  );
}
