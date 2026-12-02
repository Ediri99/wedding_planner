import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/admin/auth";
import { db } from "@/lib/supabase/admin";
import { Empty, Filters, PageHeader, Skeleton, when } from "../../ui";

export const metadata: Metadata = { title: "Audit log" };

/** Append-only record of staff actions (spec sections 17 and 21). Owner only. */
export default function AuditPage(props: PageProps<"/admin/audit">) {
  return (
    <Suspense fallback={<Skeleton rows={10} />}>
      <Audit searchParams={props.searchParams} />
    </Suspense>
  );
}

const types = ["all", "order", "payment", "product", "collection", "option", "settings", "staff", "notification"];

async function Audit({ searchParams }: { searchParams: PageProps<"/admin/audit">["searchParams"] }) {
  await requireStaffPage("audit");
  const sp = await searchParams;
  const type = typeof sp.type === "string" && types.includes(sp.type) ? sp.type : "all";
  const page = Math.max(0, Number(sp.page) || 0);
  let q = db()
    .from("audit_logs")
    .select("id, actor, action, entity_type, entity_id, changes, created_at")
    .order("id", { ascending: false })
    .range(page * 100, page * 100 + 99);
  if (type !== "all") q = q.eq("entity_type", type);
  const { data } = await q;
  const rows = (data ?? []) as { id: number; actor: string; action: string; entity_type: string; entity_id: string | null; changes: object; created_at: string }[];

  return (
    <>
      <PageHeader title="Audit log" intro="Every change to prices, settings, staff, payments and order status. Entries cannot be edited." />
      <Filters current={type} items={types.map((t) => ({ key: t, label: t === "all" ? "All" : t, href: `/admin/audit?type=${t}` }))} />
      {rows.length === 0 ? (
        <Empty>Nothing recorded yet.</Empty>
      ) : (
        <ol className="flex flex-col divide-y divide-beige rounded-lg border border-beige bg-white">
          {rows.map((r) => (
            <li key={r.id} className="p-3 text-[15px]">
              <p>
                <span className="text-label">{r.action}</span> <span className="text-taupe-deep">by {r.actor.replace("staff:", "")}</span>
                <span className="float-right text-caption text-taupe-deep">{when(r.created_at)}</span>
              </p>
              {r.entity_type === "product" && r.entity_id && (
                <Link href={`/admin/products/${r.entity_id}`} className="text-caption text-burgundy underline underline-offset-4">
                  Open product
                </Link>
              )}
              {Object.keys(r.changes ?? {}).length > 0 && (
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-words rounded bg-beige/50 p-2 text-[12px] leading-snug">
                  {JSON.stringify(r.changes, null, 1)}
                </pre>
              )}
            </li>
          ))}
        </ol>
      )}
      <div className="mt-4 flex gap-4 text-label">
        {page > 0 && (
          <Link href={`/admin/audit?type=${type}&page=${page - 1}`} className="text-burgundy underline underline-offset-4">
            Newer
          </Link>
        )}
        {rows.length === 100 && (
          <Link href={`/admin/audit?type=${type}&page=${page + 1}`} className="text-burgundy underline underline-offset-4">
            Older
          </Link>
        )}
      </div>
    </>
  );
}
