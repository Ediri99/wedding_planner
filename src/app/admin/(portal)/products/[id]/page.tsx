import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ProductImage } from "@/components/plate/product-image";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import type { Product } from "@/lib/catalogue";
import { getCatalogue, productImageUrl } from "@/lib/catalogue-data";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../../../action-form";
import { updateProductImage, uploadProductImage } from "../../../catalogue-actions";
import { Card, PageHeader, Skeleton, input, label, when } from "../../../ui";
import { adminCollections, type AdminImage, type AdminProduct } from "../data";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage(props: PageProps<"/admin/products/[id]">) {
  return (
    <Suspense fallback={<Skeleton rows={10} />}>
      <Editor params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Editor({
  params,
  searchParams,
}: {
  params: PageProps<"/admin/products/[id]">["params"];
  searchParams: PageProps<"/admin/products/[id]">["searchParams"];
}) {
  await connection();
  await requireStaffPage("catalogue");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) return <p>Product not found.</p>;
  const [{ data: row }, { data: imgs }, collections, cat] = await Promise.all([
    db().from("products").select("*").eq("id", id).maybeSingle(),
    db().from("product_images").select("id, path, alt, width, height, sort_order").eq("product_id", id).order("sort_order"),
    adminCollections(),
    getCatalogue(),
  ]);
  const product = row as AdminProduct | null;
  if (!product) return <p>Product not found.</p>;
  const images = (imgs ?? []) as AdminImage[];
  const visible = product.status === "published" || (product.status === "draft" && cat.settings.showDrafts);

  // The concept image, drawn from the saved starting design.
  const preview = {
    id: product.id,
    code: product.code,
    slug: product.slug,
    name: product.name,
    holders: product.holders,
    defaults: product.defaults,
    isConcept: true,
    photos: [],
  } as unknown as Product;

  return (
    <>
      <Link href="/admin/products" className="text-caption text-burgundy underline underline-offset-4">
        Back to products
      </Link>
      <PageHeader
        title={`${product.code} ${product.name}`}
        intro={
          <>
            <Badge tone={product.status === "published" ? "success" : product.status === "archived" ? "neutral" : "warning"}>{product.status}</Badge>{" "}
            Last saved {when(product.updated_at)} · version {product.version}
          </>
        }
        actions={
          visible ? (
            <Link href={`/shop/${product.slug}`} className="rounded-md border border-espresso px-4 py-2.5 text-label" target="_blank">
              View in shop
            </Link>
          ) : null
        }
      />
      {sp.created && (
        <p role="status" className="mb-6 rounded-md border border-success bg-white p-3 text-[15px] text-success">
          Product created. Add photos below, then publish when the price is approved.
        </p>
      )}
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <ProductForm product={product} collections={collections} options={cat.options} />
        </Card>
        <div className="flex flex-col gap-6">
          <Card title="Concept image">
            <div className="aspect-[4/5] overflow-hidden rounded-md bg-beige">
              <ProductImage product={preview} options={cat.options} view="concept" uid={`adm-${product.id}`} className="h-full w-full" />
            </div>
            <p className="mt-2 text-caption text-taupe-deep">Drawn from the saved starting design. Used until photos are added.</p>
          </Card>
          <Card title="Photos">
            <p className="mb-3 text-caption text-taupe-deep">
              JPG, PNG or WebP up to 4 MB. Photos are resized and location and camera data (EXIF) are removed before they go online.
              The first photo is the main image.
            </p>
            <ul className="mb-4 flex flex-col gap-4">
              {images.map((img, i) => (
                <li key={img.id} className="flex flex-col gap-2 border-b border-beige pb-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={productImageUrl(img.path)} alt={img.alt} className="aspect-[4/5] w-full rounded-md object-cover" />
                  <ActionForm action={updateProductImage.bind(null, img.id)} submit="Save alt text" variant="secondary" resetOnSuccess={false} className="flex flex-col gap-2">
                    <input type="hidden" name="op" value="alt" />
                    <label className={label}>
                      Alt text
                      <input name="alt" defaultValue={img.alt} required maxLength={200} className={input} />
                    </label>
                  </ActionForm>
                  <div className="flex flex-wrap gap-2">
                    {i > 0 && (
                      <ActionForm action={updateProductImage.bind(null, img.id)} submit="Move up" variant="secondary" className="flex">
                        <input type="hidden" name="op" value="up" />
                      </ActionForm>
                    )}
                    {i < images.length - 1 && (
                      <ActionForm action={updateProductImage.bind(null, img.id)} submit="Move down" variant="secondary" className="flex">
                        <input type="hidden" name="op" value="down" />
                      </ActionForm>
                    )}
                    <ActionForm action={updateProductImage.bind(null, img.id)} submit="Remove" variant="secondary" confirm="Remove this photo?" className="flex">
                      <input type="hidden" name="op" value="delete" />
                    </ActionForm>
                  </div>
                </li>
              ))}
            </ul>
            <ActionForm action={uploadProductImage.bind(null, product.id)} submit="Upload photo" className="flex flex-col gap-3">
              <input name="file" type="file" required accept="image/jpeg,image/png,image/webp" className="text-caption" aria-label="Photo file" />
              <label className={label}>
                Alt text (what the photo shows)
                <input name="alt" required maxLength={200} placeholder={`${product.name} ring plate with ivory roses`} className={input} />
              </label>
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
