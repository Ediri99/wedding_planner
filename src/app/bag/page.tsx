import type { Metadata } from "next";
import { Suspense } from "react";
import { visibleProducts } from "@/lib/catalogue";
import { BagView } from "./bag-view";

export const metadata: Metadata = { title: "Your bag", robots: { index: false } };

export default function BagPage() {
  return (
    <div className="container-page py-10 lg:py-16">
      <h1 className="mb-10">Your bag</h1>
      <Suspense
        fallback={
          <div className="flex flex-col gap-4" aria-busy="true">
            <p className="text-taupe-deep">Loading your bag…</p>
            <div className="h-40 animate-pulse rounded-lg bg-beige" />
          </div>
        }
      >
        <BagView products={visibleProducts()} />
      </Suspense>
    </div>
  );
}
