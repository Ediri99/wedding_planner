import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { business } from "@/lib/business";
import { visibleProducts } from "@/lib/catalogue";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

/** Checkout (spec section 31): submit a pre-order for capacity review. */
export default function CheckoutPage() {
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Bag", href: "/bag" }, { label: "Checkout" }]} />
      <h1 className="mt-4 mb-3">Submit your pre-order</h1>
      <p className="mb-10 max-w-2xl text-taupe-deep">
        This is a request, not a payment. We check our calendar and materials for your date, then send a quotation
        with the advance and balance. You pay nothing until you accept it.
      </p>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy="true">
            <p className="text-taupe-deep">Loading your bag…</p>
            <div className="h-64 animate-pulse rounded-lg bg-beige" />
          </div>
        }
      >
        <CheckoutForm
          products={visibleProducts()}
          deliveryFee={business.deliveryFee}
          pickup={business.pickup}
          termsVersion={business.termsVersion}
        />
      </Suspense>
    </div>
  );
}
