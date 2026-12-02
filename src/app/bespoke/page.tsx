import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { BespokeForm } from "./bespoke-form";

export const metadata: Metadata = {
  title: "Bespoke ring plates",
  description: "Request a one-of-a-kind ring plate designed around your ceremony.",
};

export default function BespokePage() {
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Bespoke" }]} />
      <div className="grid-page mt-6 gap-y-10">
        <div className="col-span-4 lg:col-span-4">
          <p className="font-script text-[34px] leading-none text-taupe-deep">Bespoke</p>
          <h1 className="mt-2">Your vision, beautifully made</h1>
          <p className="mt-4 text-[17px] text-taupe-deep">
            Tell us about your ceremony and the plate you imagine. We review every request by hand and
            reply with an itemised quotation, a proposed delivery date and the payment schedule.
          </p>
          <p className="mt-4 text-caption text-taupe-deep">
            Sending a request does not book a date. Your date is secured once you accept the quotation and
            the advance is verified.
          </p>
        </div>
        <div className="col-span-4 lg:col-span-7 lg:col-start-6">
          <BespokeForm />
        </div>
      </div>
    </div>
  );
}
