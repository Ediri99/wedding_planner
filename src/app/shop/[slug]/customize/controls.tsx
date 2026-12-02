"use client";

import type { ReactNode } from "react";
import { CheckIcon, ChevronDownIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { formatLkr } from "@/lib/money";

type Choice = { id: string; label: string; hint?: string; price?: number; color?: string };

function priceText(price: number | undefined, included: boolean) {
  if (!price) return null;
  return included ? "Included" : `+ ${formatLkr(price)}`;
}

/**
 * Radio cards. Native radios underneath, so arrow keys, labels and the
 * selected state work for keyboard and screen reader users.
 */
export function ChoiceGroup({
  legend,
  name,
  options,
  value,
  onChange,
  included = [],
  columns = 2,
}: {
  legend: string;
  name: string;
  options: Choice[];
  value: string;
  onChange: (id: string) => void;
  included?: string[];
  columns?: 1 | 2 | 3;
}) {
  return (
    <fieldset>
      <legend className="text-label mb-2">{legend}</legend>
      <div className={cn("grid gap-2", columns === 1 ? "grid-cols-1" : columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
        {options.map((o) => {
          const extra = priceText(o.price, included.includes(o.id));
          return (
            <label
              key={o.id}
              className="relative flex min-h-12 cursor-pointer flex-col justify-center rounded-md border border-taupe/50 bg-white px-3 py-2 has-[:checked]:border-espresso has-[:checked]:ring-1 has-[:checked]:ring-espresso has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-burgundy"
            >
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={value === o.id}
                onChange={() => onChange(o.id)}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-2 text-[15px] font-medium">
                {o.label}
                {value === o.id && <CheckIcon width={18} height={18} className="shrink-0" />}
              </span>
              {(o.hint || extra) && (
                <span className="text-caption text-taupe-deep">
                  {[o.hint, extra].filter(Boolean).join(" · ")}
                </span>
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Colour swatches with visible names, so colour is never the only cue. */
export function SwatchGroup({
  legend,
  name,
  options,
  value,
  onChange,
  included = [],
}: {
  legend: string;
  name: string;
  options: Choice[];
  value: string;
  onChange: (id: string) => void;
  included?: string[];
}) {
  const selected = options.find((o) => o.id === value);
  return (
    <fieldset>
      <legend className="text-label mb-2">
        {legend}: <span className="font-normal text-taupe-deep">{selected?.label}</span>
      </legend>
      <div className="flex flex-wrap gap-3">
        {options.map((o) => {
          const extra = priceText(o.price, included.includes(o.id));
          return (
            <label key={o.id} className="flex w-[72px] cursor-pointer flex-col items-center gap-1 text-center">
              <input
                type="radio"
                name={name}
                value={o.id}
                checked={value === o.id}
                onChange={() => onChange(o.id)}
                className="peer sr-only"
              />
              <span
                className="h-11 w-11 rounded-full border border-taupe/60 ring-offset-2 ring-offset-ivory peer-checked:ring-2 peer-checked:ring-espresso peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-burgundy"
                style={{ background: o.color }}
                aria-hidden="true"
              />
              <span className="text-caption leading-tight">{o.label}</span>
              {extra && <span className="text-[12px] leading-tight text-taupe-deep">{extra}</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  id,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: readonly { id: string; label: string }[];
  id: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 rounded-md border border-taupe bg-white px-3"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** One collapsible step. Uses a button with aria-expanded (spec: accordions expose state). */
export function Step({
  n,
  title,
  summary,
  open,
  onToggle,
  children,
  hasError,
}: {
  n: number;
  title: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  hasError?: boolean;
}) {
  const panelId = `step-${n}-panel`;
  return (
    <section className="border-b border-beige">
      <h2 className="font-sans text-[16px]">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-4 py-3 text-left"
        >
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border font-serif text-[18px]",
              open ? "border-espresso bg-espresso text-white" : "border-taupe text-espresso",
            )}
            aria-hidden="true"
          >
            {n}
          </span>
          <span className="flex flex-1 flex-col">
            <span className="text-label">
              Step {n}: {title}
              {hasError && <span className="ml-2 text-error">(needs attention)</span>}
            </span>
            {!open && <span className="line-clamp-1 text-caption font-normal text-taupe-deep">{summary}</span>}
          </span>
          <ChevronDownIcon className={cn("shrink-0 transition-transform", open && "rotate-180")} />
        </button>
      </h2>
      <div id={panelId} hidden={!open} className="flex flex-col gap-6 pb-8 pt-2">
        {children}
      </div>
    </section>
  );
}
