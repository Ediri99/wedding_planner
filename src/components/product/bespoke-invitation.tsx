import { ButtonLink } from "@/components/ui/button";

export function BespokeInvitation() {
  return (
    <section className="container-page py-12" aria-labelledby="bespoke-heading">
      <div className="flex flex-col items-start gap-6 rounded-lg bg-beige/60 px-6 py-12 md:flex-row md:items-center md:justify-between lg:px-12">
        <div className="max-w-xl">
          <p className="font-script text-[32px] leading-none text-taupe-deep">Something of your own?</p>
          <h2 id="bespoke-heading" className="mt-2">
            Your vision, beautifully made
          </h2>
          <p className="mt-3 text-taupe-deep">
            Share your colours, culture and inspiration. We review every request by hand and send a
            quotation before anything is booked.
          </p>
        </div>
        <ButtonLink href="/bespoke" size="lg" variant="secondary">
          Request a bespoke plate
        </ButtonLink>
      </div>
    </section>
  );
}
