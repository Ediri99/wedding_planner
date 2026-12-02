import type { Metadata } from "next";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import { ProductGridSkeleton } from "@/components/product/product-grid-skeleton";
import { visibleProducts } from "@/lib/catalogue";
import { getCatalogue } from "@/lib/catalogue-data";
import { ShopBrowser } from "./shop-browser";

export const metadata: Metadata = {
  title: "Shop all ring plates",
  description: "Personalised wedding and engagement ring plates, handcrafted in Sri Lanka.",
};

export default async function ShopPage() {
  const cat = await getCatalogue();
  return (
    <div className="container-page py-10 lg:py-16">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Shop" }]} />
      <div className="mb-10 mt-6 max-w-2xl">
        <h1>Shop all ring plates</h1>
        <p className="mt-4 text-[17px] text-taupe-deep">
          Every plate is made to order and personalised with your names and date. Prices shown are
          base prices; your final price is confirmed with your quotation.
        </p>
      </div>
      <Suspense fallback={<ProductGridSkeleton />}>
        <ShopBrowser products={visibleProducts(cat)} collections={cat.collections} options={cat.options} />
      </Suspense>
    </div>
  );
}
