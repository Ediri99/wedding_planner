import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../../action-form";
import { saveCollection } from "../../catalogue-actions";
import { Card, PageHeader, Skeleton, input, label, textarea } from "../../ui";

export const metadata: Metadata = { title: "Collections" };

export default function CollectionsAdminPage() {
  return (
    <Suspense fallback={<Skeleton rows={4} />}>
      <Collections />
    </Suspense>
  );
}

type Row = {
  id: string;
  slug: string;
  name: string;
  headline: string;
  description: string;
  status: "published" | "hidden";
  sort_order: number;
  version: number;
  products: { count: number }[];
};

function Fields({ c }: { c?: Row }) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          Name
          <input name="name" required maxLength={80} defaultValue={c?.name} className={input} />
        </label>
        {c ? (
          <p className={label}>
            Web address
            <span className="flex h-11 items-center text-[15px]">/collections/{c.slug}</span>
          </p>
        ) : (
          <label className={label}>
            Web address (optional)
            <input name="slug" maxLength={60} placeholder="made from the name" className={input} />
          </label>
        )}
        <label className={`${label} sm:col-span-2`}>
          Headline
          <input name="headline" maxLength={120} defaultValue={c?.headline} className={input} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          Description
          <textarea name="description" rows={3} maxLength={600} defaultValue={c?.description} className={textarea} />
        </label>
        <label className={label}>
          Visibility
          <select name="status" defaultValue={c?.status ?? "published"} className={input}>
            <option value="published">Shown in the shop</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <label className={label}>
          Display order
          <input name="sortOrder" type="number" min={0} max={9999} defaultValue={c?.sort_order ?? 100} className={input} />
        </label>
      </div>
    </>
  );
}

async function Collections() {
  await requireStaffPage("catalogue");
  const { data } = await db().from("collections").select("*, products(count)").order("sort_order");
  const rows = (data ?? []) as unknown as Row[];
  return (
    <>
      <PageHeader title="Collections" intro="Group designs by mood. Collections cannot be deleted, only hidden, so links keep working." />
      <div className="flex flex-col gap-4">
        {rows.map((c) => (
          <Card
            key={`${c.id}-${c.version}`}
            title={
              <span className="flex flex-wrap items-center gap-2">
                {c.name}
                <Badge tone={c.status === "published" ? "success" : "neutral"}>{c.status === "published" ? "shown" : "hidden"}</Badge>
                <span className="text-caption text-taupe-deep">{c.products[0]?.count ?? 0} products</span>
              </span>
            }
          >
            <ActionForm action={saveCollection.bind(null, c.id, c.version)} submit="Save collection" resetOnSuccess={false}>
              <Fields c={c} />
            </ActionForm>
          </Card>
        ))}
        <Card title="Add a collection">
          <ActionForm action={saveCollection.bind(null, null, 0)} submit="Add collection">
            <Fields />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
