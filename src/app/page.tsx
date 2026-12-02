import { ButtonLink } from "@/components/ui/button";
import { ProductCard } from "@/components/product/product-card";
import { products } from "@/lib/catalogue";

const steps = [
  { title: "Choose a design", body: "Start from a signature plate or describe something entirely your own." },
  { title: "Personalise it", body: "Add names, your date and lettering, and watch the preview update as you go." },
  { title: "Confirm and approve", body: "We check your date, send a quotation, then a proof for you to approve." },
  { title: "Handcrafted for you", body: "Made, inspected and delivered islandwide, or ready for pickup." },
];

/**
 * Homepage skeleton (spec section 23). Placeholder content for the scaffold;
 * the full storefront prototype is the next step.
 * Testimonials stay hidden until genuine reviews exist.
 */
export default function Home() {
  const signature = products.slice(0, 3);

  return (
    <>
      <section className="border-b border-beige">
        <div className="container-page grid-page items-center gap-y-10 py-16 lg:py-24">
          <div className="col-span-4 flex flex-col gap-6 lg:col-span-6">
            <p className="text-eyebrow text-taupe-deep">Personalised ring plates</p>
            <h1>Your forever begins with a beautiful little detail.</h1>
            <p className="max-w-prose text-[17px] text-taupe-deep">
              Handcrafted ring plates for engagements, weddings and Nikah ceremonies, created
              for your moment.
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/shop" size="lg">
                Explore the collection
              </ButtonLink>
              <ButtonLink href="/bespoke" size="lg" variant="secondary">
                Create your own
              </ButtonLink>
            </div>
          </div>
          <div className="col-span-4 lg:col-span-5 lg:col-start-8">
            <div
              role="img"
              aria-label="Hero image placeholder"
              className="aspect-[4/5] rounded-lg bg-gradient-to-br from-beige via-ivory to-rose/60 md:aspect-[16/9] lg:aspect-[4/5]"
            />
          </div>
        </div>
      </section>

      <section className="container-page py-16 lg:py-24" aria-labelledby="signature-heading">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-eyebrow text-taupe-deep">Signature collection</p>
            <h2 id="signature-heading">Created for your moment</h2>
          </div>
          <ButtonLink href="/shop" variant="text">
            View all designs
          </ButtonLink>
        </div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6">
          {signature.map((p) => (
            <ProductCard key={p.code} product={p} />
          ))}
        </div>
      </section>

      <section className="bg-beige/50 py-16 lg:py-24" aria-labelledby="how-heading">
        <div className="container-page">
          <p className="text-eyebrow text-taupe-deep">How it works</p>
          <h2 id="how-heading" className="mb-10">
            Little details, carefully made
          </h2>
          <ol className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.title} className="flex flex-col gap-2 border-t border-gold pt-6">
                <span className="font-serif text-[28px] text-taupe-deep">0{i + 1}</span>
                <h3 className="text-[22px]">{s.title}</h3>
                <p className="text-taupe-deep">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
