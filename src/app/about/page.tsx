import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "About" };

/** Placeholder: the owner's own story replaces this draft copy. */
export default function AboutPage() {
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "About" }]} />
      <div className="mt-6 max-w-2xl">
        <h1>Little details. Eternal memories.</h1>
        <p className="mt-6 text-[17px]">
          Maison de Vows is a small Sri Lankan studio that makes one thing: ring plates for the moment
          you exchange rings. Each plate is made to order, by hand, for one couple and one day.
        </p>
        <p className="mt-4 text-taupe-deep">
          Draft text for the prototype. The owner&rsquo;s own story, photographs and studio details
          will go here.
        </p>
        <ButtonLink href="/shop" size="lg" className="mt-8">
          Explore the collection
        </ButtonLink>
      </div>
    </div>
  );
}
