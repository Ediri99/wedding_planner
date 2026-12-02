import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/admin/auth";
import { getCatalogue } from "@/lib/catalogue-data";
import { Card, PageHeader, Skeleton } from "../../../ui";
import { adminCollections } from "../data";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <Suspense fallback={<Skeleton rows={10} />}>
      <NewProduct />
    </Suspense>
  );
}

async function NewProduct() {
  await requireStaffPage("catalogue");
  const [collections, cat] = await Promise.all([adminCollections(), getCatalogue()]);
  return (
    <>
      <Link href="/admin/products" className="text-caption text-burgundy underline underline-offset-4">
        Back to products
      </Link>
      <PageHeader title="Add product" intro="New designs start as drafts. Add photos after creating it, then publish once the price is approved." />
      <Card>
        <ProductForm product={null} collections={collections} options={cat.options} />
      </Card>
    </>
  );
}
