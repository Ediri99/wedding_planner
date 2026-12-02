import type { ReactNode } from "react";
import { formatEventDate } from "@/lib/configure";
import { defaultOptions, type Configuration, type OptionSet, type ShapeId } from "@/lib/options";
import { C, fitNames, isRtl, outlinePath, outlinePoint, pointsAlong } from "./geometry";

/**
 * Live SVG preview of a ring plate (spec section 09).
 *
 * Layers, bottom to top: backdrop, shadow, border (lace/pearl outside the
 * rim), mirror with reflection, flowers, holders and rings, lettering.
 * All drawn from the configuration, so it is an approximation of the
 * handmade piece, never a promise of the exact finish.
 */
export function PlatePreview({
  config,
  uid,
  label,
  sample = false,
  ghost = false,
  viewBox = "0 0 400 400",
  backdrop = true,
  className,
  options = defaultOptions,
}: {
  config: Configuration;
  /** Live option colours and wording (defaults to the original values). */
  options?: OptionSet;
  /** Unique per instance on a page, for gradient and clip ids. */
  uid: string;
  label: string;
  /** Show sample names and date when the customer has not typed any. */
  sample?: boolean;
  /** Draw the sample text faintly, so it reads as a placeholder (studio). */
  ghost?: boolean;
  viewBox?: string;
  backdrop?: boolean;
  className?: string;
}) {
  const id = (s: string) => `${uid}-${s}`;
  const shape = config.shape;
  const mirror = mirrorTones[config.mirror] ?? mirrorTones.silver;
  const holderFill = options.holderColour.find((h) => h.id === config.holderColour)?.color ?? "#f4eee2";
  const ink = options.letteringColour.find((c) => c.id === config.letteringColour)?.color ?? "#302822";
  const scale = config.size === "12in" ? 1 : 0.94;

  return (
    <svg
      viewBox={viewBox}
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <radialGradient id={id("bg")} cx="50%" cy="42%" r="75%">
          <stop offset="0%" stopColor="#fbf8f2" />
          <stop offset="70%" stopColor="#efe7da" />
          <stop offset="100%" stopColor="#e4d8c6" />
        </radialGradient>
        <linearGradient id={id("mirror")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={mirror[0]} />
          <stop offset="45%" stopColor={mirror[1]} />
          <stop offset="100%" stopColor={mirror[2]} />
        </linearGradient>
        <linearGradient id={id("sheen")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fff" stopOpacity="0" />
          <stop offset="48%" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="56%" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={id("pearl")} cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#f3eee6" />
          <stop offset="100%" stopColor="#d9cfbf" />
        </radialGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e6cf95" />
          <stop offset="50%" stopColor="#b89a60" />
          <stop offset="100%" stopColor="#8d723f" />
        </linearGradient>
        <clipPath id={id("clip")}>
          <path d={outlinePath(shape)} />
        </clipPath>
        <filter id={id("lift")} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="1.2" stdDeviation="0.8" floodColor="#302822" floodOpacity="0.35" />
        </filter>
        <filter id={id("soft")} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="10" />
        </filter>
      </defs>

      {backdrop && <rect x="-200" y="-200" width="800" height="800" fill={`url(#${id("bg")})`} />}

      <g transform={`translate(${C} ${C}) scale(${scale}) translate(${-C} ${-C})`}>
        {/* Soft shadow under the plate */}
        <ellipse cx={C} cy={C + 168} rx={150} ry={14} fill="#302822" opacity="0.14" filter={`url(#${id("soft")})`} />

        {config.border === "lace" && <LaceBorder shape={shape} />}

        {/* Mirror */}
        <path d={outlinePath(shape)} fill={`url(#${id("mirror")})`} />
        <g clipPath={`url(#${id("clip")})`}>
          <rect x="40" y="40" width="320" height="320" fill={`url(#${id("sheen")})`} />
          <path d={outlinePath(shape, 10)} fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
        </g>

        {config.border === "classic" && (
          <>
            <path d={outlinePath(shape)} fill="none" stroke={`url(#${id("gold")})`} strokeWidth="4" />
            <path d={outlinePath(shape, 9)} fill="none" stroke="#b89a60" strokeWidth="0.8" />
          </>
        )}
        {config.border === "lace" && (
          <path d={outlinePath(shape, 2)} fill="none" stroke="#e9dfcf" strokeWidth="1.5" />
        )}
        {config.border === "pearl" && <PearlBorder shape={shape} fill={`url(#${id("pearl")})`} />}

        <Flowers config={config} pearl={`url(#${id("pearl")})`} />

        <g transform={shape === "heart" ? "translate(0 14) translate(200 262) scale(1.02) translate(-200 -262)" : "translate(200 262) scale(1.2) translate(-200 -262)"}>
          <Holders holder={config.holder} fill={holderFill} gold={`url(#${id("gold")})`} pearl={`url(#${id("pearl")})`} />
        </g>

        <Lettering config={config} options={options} ink={ink} sample={sample} ghost={ghost} lift={config.finish === "mirror" ? `url(#${id("lift")})` : undefined} />
      </g>
    </svg>
  );
}

const mirrorTones: Record<string, [string, string, string]> = {
  silver: ["#c9ced3", "#f6f7f8", "#b9bfc5"],
  gold: ["#d9c08a", "#f7ecd2", "#c4a669"],
  rose: ["#dcb2a6", "#f8e6e0", "#c99a8d"],
};

/* ---------- Border ---------- */

function LaceBorder({ shape }: { shape: ShapeId }) {
  const pts = pointsAlong(shape, 64, -7);
  const holes = pointsAlong(shape, 64, -3);
  return (
    <g>
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="9.5" fill="#fffdf8" stroke="#e2d6c3" strokeWidth="0.8" />
      ))}
      {holes.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="1.6" fill="#e2d6c3" />
      ))}
    </g>
  );
}

function PearlBorder({ shape, fill }: { shape: ShapeId; fill: string }) {
  const pts = pointsAlong(shape, 78, 0);
  return (
    <g>
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="5.6" fill={fill} stroke="#cfc3b0" strokeWidth="0.4" />
      ))}
    </g>
  );
}

/* ---------- Flowers ---------- */

type Spot = { x: number; y: number; size: number; rot: number; alt: boolean };

function spots(config: Configuration): Spot[] {
  const inset = config.border === "pearl" ? 26 : 22;
  const s = config.shape;
  const mk = (p: { x: number; y: number; angle: number }, size: number, i: number): Spot => ({
    x: p.x,
    y: p.y,
    size,
    rot: (p.angle * 1.7 + i * 47) % 360,
    alt: i % 2 === 1,
  });
  if (config.arrangement === "wreath") {
    return pointsAlong(s, 18, inset).map((p, i) => mk(p, i % 3 === 0 ? 1 : 0.72, i));
  }
  if (config.arrangement === "corners") {
    const a = pointsAlong(s, 5, inset, 0.8, 0.94);
    const b = pointsAlong(s, 5, inset, 0.3, 0.44);
    return [...a, ...b].map((p, i) => mk(p, i % 5 === 2 ? 1.15 : 0.78, i));
  }
  // crescent along the lower-left edge
  return pointsAlong(s, 9, inset, 0.5, 0.82).map((p, i) => mk(p, i === 4 ? 1.25 : i % 2 ? 0.75 : 0.95, i));
}

function Flowers({ config, pearl }: { config: Configuration; pearl: string }) {
  if (config.flowers === "none") return null;
  const list = spots(config);
  const draw = (sp: Spot, i: number): ReactNode => {
    const t = `translate(${sp.x.toFixed(1)} ${sp.y.toFixed(1)}) rotate(${sp.rot.toFixed(0)}) scale(${sp.size})`;
    switch (config.flowers) {
      case "pearl-sprays":
        return <PearlSpray key={i} transform={t} fill={pearl} />;
      case "pearl-blooms":
        return <Bloom key={i} transform={t} fill="#fdfbf7" centre={pearl} />;
      case "ivory-roses":
        return <Rose key={i} transform={t} petal="#f7f0e4" shade="#e6d9c3" />;
      case "burgundy-roses":
        return sp.alt ? (
          <Rose key={i} transform={t} petal="#f7f0e4" shade="#e6d9c3" />
        ) : (
          <Rose key={i} transform={t} petal="#8a3148" shade="#5a1d2c" />
        );
      case "greenery":
        return <Sprig key={i} transform={t} />;
      case "crystal":
        return <Crystal key={i} transform={t} />;
      case "symbols":
        return sp.alt ? <InfinitySign key={i} transform={t} /> : <SmallHeart key={i} transform={t} />;
      default:
        return null;
    }
  };
  // Leaves sit behind the blooms for the rose and bloom styles.
  const leafy = ["ivory-roses", "burgundy-roses", "pearl-blooms"].includes(config.flowers);
  return (
    <g>
      {leafy &&
        list.map((sp, i) => (
          <g key={`l${i}`} transform={`translate(${sp.x} ${sp.y}) rotate(${sp.rot + 30}) scale(${sp.size})`}>
            <ellipse cx="13" cy="0" rx="10" ry="4" fill="#9aa88b" />
            <ellipse cx="-12" cy="5" rx="9" ry="3.5" fill="#86967a" transform="rotate(25)" />
          </g>
        ))}
      {list.map(draw)}
    </g>
  );
}

function Rose({ transform, petal, shade }: { transform: string; petal: string; shade: string }) {
  return (
    <g transform={transform}>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="0" cy="-7" rx="7.5" ry="9" fill={petal} stroke={shade} strokeWidth="0.6" transform={`rotate(${r})`} />
      ))}
      <circle r="7" fill={petal} stroke={shade} strokeWidth="0.7" />
      <path d="M-3.5 0a3.5 3.5 0 1 1 3.5 3.5M-1 -1a1.6 1.6 0 1 1 1.6 1.6" fill="none" stroke={shade} strokeWidth="0.8" />
    </g>
  );
}

function Bloom({ transform, fill, centre }: { transform: string; fill: string; centre: string }) {
  return (
    <g transform={transform}>
      {[0, 72, 144, 216, 288].map((r) => (
        <ellipse key={r} cx="0" cy="-8" rx="6" ry="9" fill={fill} stroke="#e4dacb" strokeWidth="0.6" transform={`rotate(${r})`} />
      ))}
      <circle r="4" fill={centre} stroke="#d6cab7" strokeWidth="0.4" />
    </g>
  );
}

function PearlSpray({ transform, fill }: { transform: string; fill: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0L-10 -10M0 0L10 -8M0 0L2 12" stroke="#b89a60" strokeWidth="0.6" />
      {[
        [0, 0, 5],
        [-10, -10, 3.6],
        [10, -8, 3.2],
        [2, 12, 3.4],
        [-6, 6, 2.6],
      ].map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={fill} stroke="#cfc3b0" strokeWidth="0.4" />
      ))}
    </g>
  );
}

function Sprig({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M-16 0Q0 -4 16 0" fill="none" stroke="#6f7f62" strokeWidth="1" />
      {[-12, -5, 2, 9].map((x, i) => (
        <ellipse key={x} cx={x} cy={i % 2 ? 4 : -5} rx="5.5" ry="2.6" fill={i % 2 ? "#8fa283" : "#a9b59b"} transform={`rotate(${i % 2 ? 25 : -25} ${x} ${i % 2 ? 4 : -5})`} />
      ))}
      <ellipse cx="16" cy="-1" rx="5" ry="2.4" fill="#8fa283" />
    </g>
  );
}

function Crystal({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <path key={r} d="M0 0L-4 -8L0 -13L4 -8Z" fill="#f4f7fb" stroke="#b9c3cf" strokeWidth="0.6" transform={`rotate(${r})`} />
      ))}
      <circle r="3" fill="#ffffff" stroke="#b89a60" strokeWidth="0.8" />
    </g>
  );
}

function SmallHeart({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 6C-9 0 -9 -7 -4.5 -7C-2 -7 0 -5 0 -3C0 -5 2 -7 4.5 -7C9 -7 9 0 0 6Z" fill="#b5707a" stroke="#702d40" strokeWidth="0.5" />
    </g>
  );
}

function InfinitySign({ transform }: { transform: string }) {
  return (
    <g transform={transform}>
      <path d="M0 0C-4 -6 -12 -6 -12 0C-12 6 -4 6 0 0C4 -6 12 -6 12 0C12 6 4 6 0 0Z" fill="none" stroke="#b89a60" strokeWidth="2" />
    </g>
  );
}

/* ---------- Holders and rings ---------- */

function Ring({ x, y, gold, gem = true }: { x: number; y: number; gold: string; gem?: boolean }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx="11" ry="10" fill="none" stroke={gold} strokeWidth="3.4" />
      <ellipse cx={x} cy={y} rx="11" ry="10" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="0.7" />
      {gem && <path d={`M${x} ${y - 16}l4 4.5-4 3.5-4-3.5z`} fill="#fbfdff" stroke="#9fb0c2" strokeWidth="0.6" />}
    </g>
  );
}

function Holders({ holder, fill, gold, pearl }: { holder: string; fill: string; gold: string; pearl: string }) {
  const dark = fill === "#702d40";
  const edge = dark ? "#4c1d2b" : "#cbbfae";
  const y = 262;
  if (holder === "shell") {
    return (
      <g>
        <path d={`M${C - 62} ${y + 18}Q${C} ${y - 70} ${C + 62} ${y + 18}Q${C} ${y + 34} ${C - 62} ${y + 18}Z`} fill={fill} stroke={edge} strokeWidth="1" />
        {[-44, -26, -9, 9, 26, 44].map((dx) => (
          <path key={dx} d={`M${C} ${y + 24}L${C + dx} ${y - 16 + Math.abs(dx) * 0.55}`} stroke={edge} strokeWidth="0.8" />
        ))}
        <circle cx={C} cy={y + 22} r="5" fill={pearl} />
        <Ring x={C - 18} y={y - 2} gold={gold} />
        <Ring x={C + 18} y={y + 1} gold={gold} gem={false} />
      </g>
    );
  }
  return (
    <g>
      {[C - 40, C + 40].map((x, i) => (
        <g key={x}>
          {holder === "boxes" && (
            <>
              <path d={`M${x - 24} ${y - 6}L${x - 20} ${y - 34}H${x + 20}L${x + 24} ${y - 6}Z`} fill={fill} stroke={edge} strokeWidth="1" opacity="0.92" />
              <rect x={x - 26} y={y - 6} width="52" height="30" rx="4" fill={fill} stroke={edge} strokeWidth="1" />
              <rect x={x - 18} y={y - 2} width="36" height="10" rx="5" fill="#000" opacity="0.12" />
            </>
          )}
          {holder === "cushions" && (
            <path
              d={`M${x - 26} ${y - 12}Q${x} ${y - 20} ${x + 26} ${y - 12}Q${x + 32} ${y + 6} ${x + 26} ${y + 22}Q${x} ${y + 28} ${x - 26} ${y + 22}Q${x - 32} ${y + 6} ${x - 26} ${y - 12}Z`}
              fill={fill}
              stroke={edge}
              strokeWidth="1"
            />
          )}
          {holder === "ribbons" && (
            <g>
              <path d={`M${x} ${y + 6}C${x - 30} ${y - 18} ${x - 30} ${y + 26} ${x} ${y + 6}Z`} fill={fill} stroke={edge} strokeWidth="1" />
              <path d={`M${x} ${y + 6}C${x + 30} ${y - 18} ${x + 30} ${y + 26} ${x} ${y + 6}Z`} fill={fill} stroke={edge} strokeWidth="1" />
              <path d={`M${x - 2} ${y + 8}L${x - 12} ${y + 32}M${x + 2} ${y + 8}L${x + 12} ${y + 32}`} stroke={fill === "#ffffff" ? edge : fill} strokeWidth="4" strokeLinecap="round" />
              <circle cx={x} cy={y + 6} r="4" fill={fill} stroke={edge} strokeWidth="1" />
            </g>
          )}
          <Ring x={x} y={holder === "ribbons" ? y - 10 : y - 4} gold={gold} gem={i === 0} />
        </g>
      ))}
    </g>
  );
}

/* ---------- Lettering ---------- */

const fontFamily: Record<string, string> = {
  script: "var(--font-pinyon), 'Brush Script MT', cursive",
  serif: "var(--font-cormorant), Georgia, serif",
  modern: "var(--font-manrope), system-ui, sans-serif",
};

function Lettering({
  config,
  options,
  ink,
  sample,
  ghost,
  lift,
}: {
  config: Configuration;
  options: OptionSet;
  ink: string;
  sample: boolean;
  ghost: boolean;
  lift?: string;
}) {
  const names = fitNames(config, sample);
  const date = formatEventDate(config.eventDate) || (sample ? "26 January 2027" : "");
  const quote =
    config.quotation === "custom"
      ? config.customQuotation.trim()
      : config.quotation === "none"
        ? ""
        : (options.quotation.find((q) => q.id === config.quotation)?.label ?? "");
  const religious =
    config.religious === "custom"
      ? config.customReligious.trim()
      : config.religious === "none"
        ? ""
        : (options.religious.find((r) => r.id === config.religious)?.label ?? "");
  const top = outlinePoint(config.shape, 0, 0).y;
  const modern = config.font === "modern";
  const nameY = config.shape === "heart" ? 162 : 152;
  const muted = ghost && !config.name1 && !config.name2;

  return (
    <g fill={ink} filter={lift} textAnchor="middle">
      {religious && (
        <text
          x={C}
          y={Math.max(top + 46, config.shape === "heart" ? 132 : 104)}
          direction={isRtl(religious) ? "rtl" : "ltr"}
          style={{ fontFamily: fontFamily.serif, fontSize: 14, fontStyle: "italic", letterSpacing: "0.04em" }}
        >
          {religious}
        </text>
      )}
      {names.text && (
        <text
          x={C}
          y={nameY}
          direction={isRtl(names.text) ? "rtl" : "ltr"}
          opacity={muted ? 0.55 : 1}
          textLength={names.overflow ? names.width : undefined}
          lengthAdjust="spacingAndGlyphs"
          style={{
            fontFamily: fontFamily[config.font] ?? fontFamily.script,
            fontSize: names.size,
            fontWeight: modern ? 600 : 500,
            letterSpacing: modern ? "0.16em" : undefined,
            textTransform: modern ? "uppercase" : undefined,
          }}
        >
          {names.text}
        </text>
      )}
      {date && (
        <text
          x={C}
          y={nameY + 30}
          opacity={ghost && !config.eventDate ? 0.55 : 1}
          style={{ fontFamily: fontFamily.modern, fontSize: 10.5, fontWeight: 600, letterSpacing: "0.24em", textTransform: "uppercase" }}
        >
          {date}
        </text>
      )}
      {quote && (
        <text
          x={C}
          y={nameY + (config.shape === "heart" ? 50 : 54)}
          textLength={quote.length > 34 ? 230 : undefined}
          lengthAdjust="spacingAndGlyphs"
          style={{ fontFamily: fontFamily.serif, fontSize: 14, fontStyle: "italic" }}
        >
          {quote}
        </text>
      )}
    </g>
  );
}
