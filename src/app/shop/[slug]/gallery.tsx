"use client";

import { useRef, useState, type ReactNode } from "react";
import { CloseIcon, ZoomIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

/**
 * Product gallery (spec section 27). Thumbnails are buttons, so the gallery
 * works by keyboard; zoom opens a native modal dialog, which traps focus and
 * restores it on close.
 */
export function Gallery({
  views,
  name,
}: {
  views: { label: string; image: ReactNode; thumb: ReactNode; zoom: ReactNode }[];
  name: string;
}) {
  const [active, setActive] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = views[active];

  return (
    <div className="flex flex-col gap-3">
      <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-beige">
        {current.image}
        <button
          type="button"
          onClick={() => dialog.current?.showModal()}
          className="absolute right-3 top-3 flex h-11 items-center gap-2 rounded-full bg-white/90 px-4 text-label shadow-soft hover:bg-white"
        >
          <ZoomIcon /> Zoom
        </button>
      </div>
      <ul className="grid grid-cols-4 gap-3" aria-label={`${name} images`}>
        {views.map((v, i) => (
          <li key={v.label}>
            <button
              type="button"
              aria-label={`Show ${v.label.toLowerCase()}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={cn(
                "block aspect-square w-full overflow-hidden rounded-md border-2 bg-beige",
                i === active ? "border-espresso" : "border-transparent hover:border-taupe",
              )}
            >
              {v.thumb}
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={dialog}
        aria-label={`${current.label}, enlarged`}
        className="m-auto h-[min(92vh,900px)] w-[min(92vw,900px)] rounded-lg bg-ivory p-0 backdrop:bg-espresso/60"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="relative h-full w-full">
          {current.zoom}
          <button
            type="button"
            autoFocus
            aria-label="Close zoom"
            onClick={() => dialog.current?.close()}
            className="absolute right-3 top-3 flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-soft"
          >
            <CloseIcon />
          </button>
        </div>
      </dialog>
    </div>
  );
}
