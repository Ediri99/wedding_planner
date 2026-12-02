import Link from "next/link";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "text";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-md text-label transition-colors duration-150 select-none " +
  "disabled:cursor-not-allowed aria-disabled:cursor-not-allowed";

const variants: Record<Variant, string> = {
  // Espresso with white text; hover darkens.
  primary:
    "bg-espresso text-white hover:bg-espresso-hover " +
    "disabled:bg-beige disabled:text-taupe-deep aria-disabled:bg-beige aria-disabled:text-taupe-deep",
  // Outlined.
  secondary:
    "border border-espresso bg-transparent text-espresso hover:bg-beige " +
    "disabled:border-taupe disabled:text-taupe-deep",
  // Underlined text link style.
  text: "text-burgundy underline underline-offset-4 hover:text-espresso disabled:text-taupe-deep",
};

const sizes: Record<Size, string> = {
  md: "min-h-11 px-4",
  lg: "min-h-12 px-6 text-[15px]",
};

type CommonProps = {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  /** Explains why the button is disabled (spec: "disabled explains reason"). */
  disabledReason,
  ...props
}: CommonProps & ComponentProps<"button"> & { disabledReason?: string }) {
  const reasonId = useId();
  const showReason = Boolean(props.disabled && disabledReason);
  const button = (
    <button
      type="button"
      className={cn(base, variants[variant], variant !== "text" && sizes[size], className)}
      aria-describedby={showReason ? reasonId : undefined}
      {...props}
    />
  );
  if (!showReason) return button;
  return (
    <span className="inline-flex flex-col gap-1">
      {button}
      <span id={reasonId} className="text-caption text-taupe-deep">
        {disabledReason}
      </span>
    </span>
  );
}

export function ButtonLink({
  variant = "primary",
  size = "md",
  className,
  ...props
}: CommonProps & ComponentProps<typeof Link>) {
  return (
    <Link
      className={cn(base, variants[variant], variant !== "text" && sizes[size], className)}
      {...props}
    />
  );
}
