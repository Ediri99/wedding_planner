"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CloseIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/**
 * Side drawer: traps focus, closes on Escape or backdrop, restores focus
 * (spec section 41). Portalled to body because the sticky header's
 * backdrop blur would otherwise clip a fixed overlay.
 */
export function Drawer({
  open,
  onClose,
  title,
  side = "left",
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  side?: "left" | "right";
  children: ReactNode;
  footer?: ReactNode;
}) {
  if (!open) return null;
  return createPortal(
    <DrawerPanel onClose={onClose} title={title} side={side} footer={footer}>
      {children}
    </DrawerPanel>,
    document.body,
  );
}

function DrawerPanel({
  onClose,
  title,
  side,
  children,
  footer,
}: {
  onClose: () => void;
  title: string;
  side: "left" | "right";
  children: ReactNode;
  footer?: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input:not([disabled]), select, textarea",
        ) ?? [],
      );
    focusables()[0]?.focus();
    document.body.style.overflow = "hidden";

    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") return onClose();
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
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-espresso/40" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          "absolute inset-y-0 flex w-[min(360px,88vw)] flex-col bg-ivory shadow-lift",
          side === "left" ? "left-0" : "right-0",
        )}
      >
        <div className="flex h-header items-center justify-between border-b border-beige px-4">
          <h2 className="text-[22px]">{title}</h2>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center"
            aria-label={`Close ${title.toLowerCase()}`}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-6">{children}</div>
        {footer && <div className="border-t border-beige p-4">{footer}</div>}
      </div>
    </div>
  );
}
