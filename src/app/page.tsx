import { ProductImage } from "@/components/plate/product-image";
import { BespokeInvitation } from "@/components/product/bespoke-invitation";
import { CollectionCard } from "@/components/product/collection-card";
import { ProductCard } from "@/components/product/product-card";
import { ButtonLink } from "@/components/ui/button";
import { ChevronDownIcon } from "@/components/ui/icons";
import { getProduct, productsIn, visibleProducts } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";

const steps = [
  { title: "Choose a design", body: "Start from a signature plate or describe something entirely your own." },
  { title: "Personalise it", body: "Add names, your date and lettering, and watch the preview update as you go." },
  { title: "Confirm and approve", body: "We check your date, send a quotation, then a proof for you to approve." },
  { title: "Handcrafted for you", body: "Made, inspected and delivered islandwide, or ready for pickup." },
];

// Draft answers for the owner to confirm; policies are not final.
const faqs = [
  {
    q: "How far ahead should I order?",
    a: "Most designs take two to four weeks to make, plus delivery. Order as early as you can; we confirm your date before asking for payment.",
  },
  {
    q: "Is my date booked when I place a pre-order?",
    a: "Not yet. A pre-order is a request. We check capacity and materials, then send a quotation. Your date is secured once the advance is verified.",
  },
  {
    q: "Will I see the design before it is made?",
    a: "Yes. After the advance, we send a proof with your exact names, date and wording. We only start making it once you approve.",
  },
  {
    q: "Can you letter in Sinhala, Tamil or Arabic?",
    a: "Yes, by request. Scripts are checked by hand and shown in your proof, so every character is right.",
  },
  {
    q: "Do you deliver outside Colombo?",
    a: "We deliver islandwide by courier, or you can arrange a pickup. The delivery fee for your area is shown at checkout.",
  },
];

/**
 * Homepage (spec sections 23 and 24). Testimonials stay hidden until
 * genuine reviews exist.
 */
export default async function Home() {
  const cat = await getCatalogue();
  const all = visibleProducts(cat);
  const signature = all.slice(0, 3);
  const hero = getProduct(cat, "la-dentelle") ?? all[0];
  const studioExample = getProduct(cat, "rouge-damour") ?? all[1] ?? all[0];

  return (
    <>
      <section className="border-b border-beige">
        <div className="container-page grid-page items-center gap-y-10 py-12 lg:py-20">
          <div className="col-span-4 flex flex-col gap-6 lg:col-span-6">
            <p className="text-eyebrow text-taupe-deep">Personalised ring plates</p>
            <h1>Your forever begins with a beautiful little detail.</h1>
            <p className="max-w-prose text-[17px] text-taupe-deep">
              Handcrafted ring plates for engagements, weddings and Nikah ceremonies, created for your
              moment.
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
            {hero && (
              <div className="relative aspect-[4/5] overflow-hidden rounded-lg bg-beige md:aspect-[16/9] lg:aspect-[4/5]">
                <ProductImage product={hero} options={cat.options} uid="hero" priority className="h-full w-full" />
                {hero.photos.length === 0 && (
                  <span className="absolute bottom-3 left-3 rounded-sm border border-beige bg-white/90 px-2 py-0.5 text-caption text-taupe-deep">
                    Concept image · {hero.name}
                  </span>
                )}
              </div>
            )}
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
            <ProductCard key={p.code} product={p} options={cat.options} />
          ))}
        </div>
      </section>

      {studioExample && (
      <section className="bg-beige/50 py-16 lg:py-24" aria-labelledby="personalise-heading">
        <div className="container-page grid-page items-center gap-y-10">
          <div className="col-span-4 lg:col-span-6">
            <div className="aspect-square overflow-hidden rounded-lg bg-beige shadow-soft">
              <ProductImage product={studioExample} options={cat.options} uid="home-studio" view="concept" className="h-full w-full" />
            </div>
          </div>
          <div className="col-span-4 flex flex-col gap-5 lg:col-span-5 lg:col-start-8">
            <p className="text-eyebrow text-taupe-deep">Customization studio</p>
            <h2 id="personalise-heading">See it before we make it</h2>
            <p className="text-[17px] text-taupe-deep">
              Choose the shape, mirror, flowers and ring holders, then add your names, date and a line
              that means something to you. The preview and price update with every change.
            </p>
            <ul className="flex flex-col gap-2">
              {["Live preview as you type", "Clear price for every option", "A proof to approve before we start"].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <span className="h-px w-6 bg-gold" aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
            <div>
              <ButtonLink href={`/shop/${studioExample.slug}/customize`} size="lg">
                Start personalising
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
      )}

      <section className="container-page py-16 lg:py-24" aria-labelledby="collections-heading">
        <p className="text-eyebrow text-taupe-deep">Collections</p>
        <h2 id="collections-heading" className="mb-10">
          Find your style
        </h2>
        <div className="grid gap-x-6 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {cat.collections.map((c) => {
            const items = productsIn(cat, c.slug);
            return items[0] ? <CollectionCard key={c.slug} collection={c} cover={items[0]} count={items.length} options={cat.options} /> : null;
          })}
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

      <section className="container-page py-16 lg:py-24" aria-labelledby="faq-heading">
        <div className="grid-page gap-y-8">
          <div className="col-span-4 lg:col-span-4">
            <p className="text-eyebrow text-taupe-deep">Questions</p>
            <h2 id="faq-heading">Before you order</h2>
          </div>
          <div className="col-span-4 divide-y divide-beige border-y border-beige lg:col-span-8">
            {faqs.map((f) => (
              <details key={f.q} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-4 font-serif text-[20px]">
                  {f.q}
                  <ChevronDownIcon className="shrink-0 transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-prose pb-5 text-taupe-deep">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <BespokeInvitation />
    </>
  );
}
