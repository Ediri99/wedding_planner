import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "How it works" };

const stages = [
  ["Discover and personalise", "Pick a design and make it yours in the studio, or send a bespoke request."],
  ["Request and capacity check", "Submit your pre-order. We check your date, materials and our workload. This is a request, not a booking."],
  ["Quotation and advance", "We send the confirmed price. Once your advance is verified, your date is secured."],
  ["Proof and approval", "You receive a proof with your exact names, date and wording, and approve it before we begin."],
  ["Handcrafting and quality check", "We make your plate, then inspect every detail against the approved proof."],
  ["Balance and delivery", "After the balance is verified we dispatch islandwide, or arrange your pickup."],
];

export default function HowItWorksPage() {
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "How it works" }]} />
      <h1 className="mt-6 max-w-2xl">From first idea to your ceremony</h1>
      <ol className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {stages.map(([title, body], i) => (
          <li key={title} className="flex flex-col gap-2 border-t border-gold pt-6">
            <span className="font-serif text-[28px] text-taupe-deep">0{i + 1}</span>
            <h2 className="text-[24px]">{title}</h2>
            <p className="text-taupe-deep">{body}</p>
          </li>
        ))}
      </ol>
      <ButtonLink href="/shop" size="lg" className="mt-12">
        Explore the collection
      </ButtonLink>
    </div>
  );
}
