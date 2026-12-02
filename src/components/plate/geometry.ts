import type { Configuration, ShapeId } from "@/lib/options";
import { MAX_NAME } from "@/lib/options";
import { namesLine } from "@/lib/configure";

/**
 * Plate geometry in a normalized 400 x 400 space centred on (200, 200).
 * Every layer (border, flowers, holders, text) is placed from these
 * functions, so a shape change moves everything consistently.
 */
export const C = 200;

type Pt = { x: number; y: number; angle: number };

/** Point on the plate outline at t in [0, 1), starting top-centre, clockwise. */
export function outlinePoint(shape: ShapeId, t: number, inset = 0): Pt {
  const a = t * Math.PI * 2;
  let x: number;
  let y: number;
  switch (shape) {
    case "oval": {
      x = C + (168 - inset) * Math.sin(a);
      y = C - (138 - inset) * Math.cos(a);
      break;
    }
    case "square": {
      // Superellipse (n = 5) reads as a soft-cornered square.
      const n = 5;
      const s = Math.sin(a);
      const c = Math.cos(a);
      const r = 150 - inset;
      x = C + r * Math.sign(s) * Math.abs(s) ** (2 / n);
      y = C - r * Math.sign(c) * Math.abs(c) ** (2 / n);
      break;
    }
    case "heart": {
      const k = (164 - inset * 1.1) / 16;
      const hx = 16 * Math.sin(a) ** 3;
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      x = C + hx * k;
      y = C + (hy - 2.5) * k + 4;
      break;
    }
    default: {
      x = C + (152 - inset) * Math.sin(a);
      y = C - (152 - inset) * Math.cos(a);
    }
  }
  return { x, y, angle: (a * 180) / Math.PI };
}

export function outlinePath(shape: ShapeId, inset = 0, steps = 160) {
  let d = "";
  for (let i = 0; i < steps; i++) {
    const p = outlinePoint(shape, i / steps, inset);
    d += `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  return `${d}Z`;
}

/** Evenly spaced points along the outline (by arc length, not by angle). */
export function pointsAlong(shape: ShapeId, count: number, inset = 0, from = 0, to = 1) {
  const samples = 600;
  const pts = Array.from({ length: samples + 1 }, (_, i) =>
    outlinePoint(shape, from + ((to - from) * i) / samples, inset),
  );
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  }
  const total = lengths[lengths.length - 1];
  const closed = to - from >= 1;
  const out: Pt[] = [];
  for (let k = 0; k < count; k++) {
    const target = closed ? (total * k) / count : (total * k) / Math.max(1, count - 1);
    let j = lengths.findIndex((l) => l >= target);
    if (j < 0) j = pts.length - 1;
    out.push(pts[j]);
  }
  return out;
}

/** Width available for the names line, per shape. */
const safeWidth: Record<ShapeId, number> = { round: 236, oval: 270, square: 262, heart: 214 };

const fontMetrics = {
  script: { base: 42, k: 0.4, min: 20 },
  serif: { base: 36, k: 0.46, min: 18 },
  modern: { base: 24, k: 0.78, min: 13 },
} as const;

export function fontFor(font: string) {
  return fontMetrics[font as keyof typeof fontMetrics] ?? fontMetrics.script;
}

/**
 * Fits the names line within the safe area by shrinking the font. Flags
 * overflow when even the minimum size would not fit, so the customer is
 * warned rather than silently clipped.
 */
export function fitNames(config: Configuration, placeholder: boolean) {
  const text = namesLine(config, placeholder);
  const m = fontFor(config.font);
  const width = safeWidth[config.shape] ?? 236;
  const needed = Math.max(1, text.length) * m.k;
  const size = Math.min(m.base, width / needed);
  const tooLong =
    size < m.min ||
    config.name1.length > MAX_NAME ||
    config.name2.length > MAX_NAME;
  return { text, size: Math.max(size, m.min), overflow: tooLong, width };
}

export const isRtl = (s: string) => /[֐-ࣿיִ-﷿ﹰ-﻿]/.test(s);
