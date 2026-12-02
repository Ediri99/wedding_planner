import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

type Tone = "neutral" | "concept" | "success" | "error" | "warning" | "info";

const tones: Record<Tone, string> = {
  neutral: "bg-beige text-espresso",
  concept: "bg-white/90 text-taupe-deep border border-beige",
  success: "bg-white text-success border border-success",
  error: "bg-white text-error border border-error",
  warning: "bg-white text-warning border border-warning",
  info: "bg-white text-info border border-info",
};

/** Status pill. Always carries text, never colour alone. */
export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-sm px-2 py-0.5 text-caption",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
