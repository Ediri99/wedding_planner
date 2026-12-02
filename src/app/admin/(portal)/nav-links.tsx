"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

export function NavLinks({ sections }: { sections: { title: string; links: { href: string; label: string }[] }[] }) {
  const path = usePathname();
  const active = (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
  return (
    <nav aria-label="Admin" className="flex gap-6 overflow-x-auto pb-1 lg:flex-col lg:gap-5 lg:overflow-visible">
      {sections.map((s) => (
        <div key={s.title} className="shrink-0">
          <p className="mb-1 text-eyebrow text-taupe-deep">{s.title}</p>
          <ul className="flex gap-1 lg:flex-col">
            {s.links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  aria-current={active(l.href) ? "page" : undefined}
                  className={cn(
                    "block whitespace-nowrap rounded-md px-3 py-2 text-[15px]",
                    active(l.href) ? "bg-espresso text-white" : "hover:bg-beige",
                  )}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
