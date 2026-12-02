"use client";

import { useSyncExternalStore } from "react";
import type { Configuration } from "./options";

/**
 * Prototype bag, kept in this browser's localStorage. In the real build the
 * bag is stored server-side so prices and options are revalidated there.
 * Each item keeps its own configuration (spec section 11); quantity only
 * changes for identical designs.
 */
export type BagItem = {
  id: string;
  slug: string;
  config: Configuration;
  quantity: number;
};

const KEY = "mdv-bag-v1";
const SAVED_KEY = "mdv-saved-designs-v1";
const listeners = new Set<() => void>();
let cache: BagItem[] | null = null;
const EMPTY: BagItem[] = [];

function read(): BagItem[] {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    cache = Array.isArray(parsed) ? (parsed as BagItem[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(items: BagItem[]) {
  cache = items;
  localStorage.setItem(KEY, JSON.stringify(items));
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useBag(): BagItem[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export function useBagCount(): number {
  return useBag().reduce((n, item) => n + item.quantity, 0);
}

const same = (a: Configuration, b: Configuration) => JSON.stringify(a) === JSON.stringify(b);

export const bag = {
  add(slug: string, config: Configuration) {
    const items = read();
    const match = items.find((i) => i.slug === slug && same(i.config, config));
    if (match) {
      write(items.map((i) => (i === match ? { ...i, quantity: i.quantity + 1 } : i)));
      return match.id;
    }
    const id = crypto.randomUUID();
    write([...items, { id, slug, config, quantity: 1 }]);
    return id;
  },
  update(id: string, config: Configuration) {
    write(read().map((i) => (i.id === id ? { ...i, config } : i)));
  },
  setQuantity(id: string, quantity: number) {
    write(read().map((i) => (i.id === id ? { ...i, quantity: Math.max(1, Math.min(10, quantity)) } : i)));
  },
  remove(id: string) {
    write(read().filter((i) => i.id !== id));
  },
  get(id: string) {
    return read().find((i) => i.id === id);
  },
  /** Empties the bag after a pre-order is submitted. */
  clear() {
    write([]);
  },
};

/** Saved designs (spec: save versioned JSON, not a screenshot). Device-only for now. */
export function saveDesign(slug: string, config: Configuration) {
  const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "[]") as unknown[];
  saved.push({ slug, config, savedAt: new Date().toISOString() });
  localStorage.setItem(SAVED_KEY, JSON.stringify(saved.slice(-20)));
}
