import type { Metadata } from "next";
import { Monogram, Wordmark } from "@/components/brand/logo";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/field";
import { ProductCard } from "@/components/product/product-card";
import { getCatalogue } from "@/lib/catalogue-data";

export const metadata: Metadata = {
  title: "Style guide",
  robots: { index: false, follow: false },
};

const palette = [
  { name: "Porcelain ivory", token: "ivory", hex: "#FAF8F3", use: "70% of surfaces" },
  { name: "White", token: "white", hex: "#FFFFFF", use: "Cards, inputs" },
  { name: "Soft beige", token: "beige", hex: "#EDE5D8", use: "20% of surfaces" },
  { name: "Espresso", token: "espresso", hex: "#302822", use: "Text, primary button" },
  { name: "Warm taupe", token: "taupe", hex: "#8A796B", use: "Borders, large text only" },
  { name: "Taupe deep", token: "taupe-deep", hex: "#6E6053", use: "Small secondary text (added for AA)" },
  { name: "Champagne gold", token: "gold", hex: "#B89A60", use: "Decorative only, never text" },
  { name: "Dusty rose", token: "rose", hex: "#D8B7B0", use: "Accent surfaces" },
  { name: "Burgundy", token: "burgundy", hex: "#702D40", use: "Links, focus outlines" },
];

const semantic = [
  { name: "Success", hex: "#24613D", tone: "success" as const },
  { name: "Error", hex: "#9B2837", tone: "error" as const },
  { name: "Warning", hex: "#76500B", tone: "warning" as const },
  { name: "Info", hex: "#24577A", tone: "info" as const },
];

const typeScale = [
  { tag: "h1", label: "H1 · 64 / 40 · 500 / 1.05" },
  { tag: "h2", label: "H2 · 44 / 32 · 500 / 1.15" },
  { tag: "h3", label: "H3 · 30 / 26 · 600 / 1.25" },
  { tag: "h4", label: "H4 · 24 / 22 · 600 / 1.25" },
  { tag: "h5", label: "H5 · 20 / 18 · 600 / 1.25" },
  { tag: "h6", label: "H6 · 18 / 16 · 600 / 1.25" },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-beige py-12">
      <h2 className="mb-8 text-[28px] lg:text-[32px]">{title}</h2>
      {children}
    </section>
  );
}

/** Internal reference for the design system (spec sections 04–06 and 41). */
export default async function StyleGuide() {
  return (
    <div className="container-page py-12">
      <p className="text-eyebrow text-taupe-deep">Internal · not indexed</p>
      <h1 className="mb-4">Design system</h1>
      <p className="mb-8 max-w-prose text-taupe-deep">
        Tokens live in <code>src/app/globals.css</code>. Every pairing below has been checked
        against WCAG 2.2 AA.
      </p>

      <Section title="Brand">
        <div className="flex flex-wrap items-center gap-12">
          <Wordmark withTagline />
          <Monogram className="h-16 w-16" title="MV monogram" />
          <p className="font-script text-[40px] text-espresso">Alex &amp; Sam</p>
        </div>
      </Section>

      <Section title="Colour">
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {palette.map((c) => (
            <li key={c.token} className="overflow-hidden rounded-lg border border-beige bg-white">
              <div className="h-20" style={{ background: c.hex }} />
              <div className="p-3">
                <p className="text-label">{c.name}</p>
                <p className="text-caption text-taupe-deep">
                  {c.hex} · <code>{c.token}</code>
                </p>
                <p className="text-caption text-taupe-deep">{c.use}</p>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex flex-wrap gap-3">
          {semantic.map((s) => (
            <Badge key={s.name} tone={s.tone}>
              {s.name} {s.hex}
            </Badge>
          ))}
        </div>
      </Section>

      <Section title="Typography">
        <div className="flex flex-col gap-6">
          {typeScale.map(({ tag: Tag, label }) => (
            <div key={Tag} className="flex flex-col gap-1">
              <span className="text-caption text-taupe-deep">{label}</span>
              <Tag>Little details. Eternal memories.</Tag>
            </div>
          ))}
          <div>
            <span className="text-caption text-taupe-deep">Body · Manrope 16 · 400 / 1.6</span>
            <p className="max-w-prose">
              Each ring plate is made to order. We confirm your date and materials before asking
              for payment, then send a proof so you can check every name and date.
            </p>
          </div>
          <p className="text-label">Label / button · 14 · 600 / 1.4</p>
          <p className="text-caption">Caption / error · 13 · 500 / 1.5</p>
          <p>
            Text link: <a href="#">read our delivery policy</a>
          </p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-start gap-4">
          <Button>Customize &amp; pre-order</Button>
          <Button variant="secondary">Save design</Button>
          <Button variant="text">Reset</Button>
          <ButtonLink href="/shop" size="lg">
            Explore the collection
          </ButtonLink>
          <Button id="demo-disabled" disabled disabledReason="Choose a ring holder first.">
            Continue to bag
          </Button>
        </div>
      </Section>

      <Section title="Form fields">
        <form className="grid max-w-2xl gap-6 md:grid-cols-2">
          <TextField label="Names" placeholder="Alex & Sam" helper="Up to 30 characters." required />
          <TextField label="Event date" type="date" required />
          <TextField
            label="Email"
            type="email"
            defaultValue="alex@"
            error="Enter a full email address, like name@example.com."
          />
          <TextField label="Phone" type="tel" disabled helper="Locked after verification." />
          <TextArea
            className="md:col-span-2"
            label="Special instructions"
            helper="Tell us about religious wording or anything we should know."
          />
        </form>
      </Section>

      <Section title="Product cards">
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
          {(await getCatalogue()).products.slice(0, 4).map((p) => (
            <ProductCard key={p.code} product={p} />
          ))}
        </div>
      </Section>
    </div>
  );
}
