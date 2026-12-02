import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Shared admin styles and building blocks (spec section 41, admin variant). */
export const input = "h-11 w-full rounded-md border border-taupe bg-white px-3 text-[15px]";
export const textarea = "w-full rounded-md border border-taupe bg-white px-3 py-2 text-[15px]";
export const label = "flex flex-col gap-1 text-caption";
export const check = "flex items-center gap-2 text-[15px]";

export const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

export const day = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Today's date in Sri Lanka (spec: date filters use Asia/Colombo). */
export function colomboToday() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date());
}

export function PageHeader({ title, intro, actions }: { title: string; intro?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        <h1 style={{ fontSize: "var(--text-h2)" }}>{title}</h1>
        {intro && <p className="mt-2 text-[15px] text-taupe-deep">{intro}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </div>
  );
}

export function Card({ title, children, className, id }: { title?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cn("rounded-lg border border-beige bg-white p-4 sm:p-5", className)}>
      {title && (
        <h2 className="mb-3" style={{ fontSize: "var(--text-h4)" }}>
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-lg border border-dashed border-taupe/60 bg-white px-6 py-10 text-center text-[15px] text-taupe-deep">
      <p>{children}</p>
      {action && (
        <Link href={action.href} className="mt-3 inline-block text-label text-burgundy underline underline-offset-4">
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function Filters({ items, current }: { items: { key: string; label: string; href: string }[]; current: string }) {
  return (
    <nav aria-label="Filter" className="mb-6 flex flex-wrap gap-2 text-label">
      {items.map((f) => (
        <Link
          key={f.key}
          href={f.href}
          aria-current={current === f.key ? "page" : undefined}
          className={current === f.key ? "rounded-md bg-espresso px-3 py-1.5 text-white" : "rounded-md border border-taupe/50 bg-white px-3 py-1.5"}
        >
          {f.label}
        </Link>
      ))}
    </nav>
  );
}

export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy="true">
      <p className="sr-only">Loading…</p>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-md bg-beige" />
      ))}
    </div>
  );
}
