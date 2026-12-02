"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { BagIcon, CloseIcon, HeartIcon, MenuIcon, SearchIcon, TruckIcon } from "@/components/ui/icons";
import { mainNav, site } from "@/lib/site";
import { useBagCount } from "@/lib/bag";
import { cn } from "@/lib/cn";

const utility = [
  { label: "Search", href: "/search", Icon: SearchIcon },
  { label: "Wishlist", href: "/wishlist", Icon: HeartIcon },
  { label: "Track an order", href: "/track", Icon: TruckIcon },
  { label: "Bag", href: "/bag", Icon: BagIcon },
] as const;

/** Header: 72px desktop, 56px mobile (spec section 41). */
export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const closeMenu = useCallback(() => setOpen(false), []);
  const bagCount = useBagCount();

  return (
    <header className="sticky top-0 z-40 border-b border-beige bg-ivory/95 backdrop-blur supports-[backdrop-filter]:bg-ivory/85">
      <div className="container-page flex h-header items-center justify-between gap-4 lg:h-header-lg">
        {/* Mobile: menu / MV / bag */}
        <button
          type="button"
          className="-ml-2 flex h-11 w-11 items-center justify-center lg:hidden"
          aria-label="Open menu"
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen(true)}
        >
          <MenuIcon />
        </button>

        <Link href="/" aria-label={`${site.name} home`} className="flex items-center gap-3">
          <Monogram className="h-9 w-9 lg:hidden" />
          <span className="hidden lg:block">
            <Wordmark />
          </span>
        </Link>

        {/* The active-page marker reads the URL, so it streams in; the links render immediately. */}
        <Suspense fallback={<DesktopNav />}>
          <ActiveDesktopNav />
        </Suspense>

        <ul className="flex items-center gap-1">
          {utility.map(({ label, href, Icon }) => (
            <li key={href} className={cn(label !== "Bag" && "hidden lg:block")}>
              <Link
                href={href}
                aria-label={label === "Bag" && bagCount ? `Bag, ${bagCount} ${bagCount === 1 ? "item" : "items"}` : label}
                className="relative flex h-11 w-11 items-center justify-center rounded-md hover:bg-beige"
              >
                <Icon />
                {label === "Bag" && bagCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0.5 top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-burgundy px-1 text-[11px] font-semibold text-white"
                  >
                    {bagCount}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Portalled to body: the header's backdrop blur would otherwise clip a fixed drawer. */}
      {open && createPortal(<MobileMenu onClose={closeMenu} />, document.body)}
    </header>
  );
}

function ActiveDesktopNav() {
  return <DesktopNav pathname={usePathname()} />;
}

function DesktopNav({ pathname }: { pathname?: string }) {
  return (
    <nav aria-label="Main" className="hidden lg:block">
      <ul className="flex items-center gap-8">
        {mainNav.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={pathname?.startsWith(item.href) ? "page" : undefined}
              className="text-label underline-offset-8 hover:underline aria-[current=page]:underline"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Drawer that traps focus and restores it on close (spec section 24). */
function MobileMenu({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const initialPath = useRef(pathname);

  useEffect(() => {
    if (pathname !== initialPath.current) onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>("a[href], button:not([disabled])") ?? [],
      );
    focusables()[0]?.focus();
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab") return;
      const items = focusables();
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <div className="absolute inset-0 bg-espresso/40" onClick={onClose} aria-hidden="true" />
      <div
        id="mobile-menu"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className="absolute inset-y-0 left-0 flex w-[min(320px,85vw)] flex-col bg-ivory shadow-lift"
      >
        <div className="flex h-header items-center justify-between border-b border-beige px-4">
          <Wordmark />
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center"
            aria-label="Close menu"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-4 py-6">
          <ul className="flex flex-col">
            {mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="block border-b border-beige py-4 font-serif text-[22px]">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
          <ul className="mt-6 flex flex-col gap-1">
            {utility.map(({ label, href, Icon }) => (
              <li key={href}>
                <Link href={href} className="flex min-h-11 items-center gap-3 text-label">
                  <Icon /> {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
