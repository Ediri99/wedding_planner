import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { can, requireStaffPage } from "@/lib/admin/auth";
import { formatLkr } from "@/lib/money";
import { statusLabel, type OrderStatus } from "@/lib/orders/status";
import { db } from "@/lib/supabase/admin";
import { Empty, Filters, PageHeader, Skeleton, colomboToday, day, input } from "../../ui";

export const metadata: Metadata = { title: "Orders" };

/** Searchable order queue (spec sections 13 and 39). */
export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <Queue searchParams={props.searchParams} />
    </Suspense>
  );
}

const needsAction: OrderStatus[] = ["awaiting_review", "design_preparation", "revision_requested", "approved", "in_production", "quality_check", "ready_for_dispatch"];

const groups: Record<string, OrderStatus[]> = {
  waiting: ["quoted", "awaiting_advance", "awaiting_approval", "awaiting_balance"],
  production: ["approved", "in_production", "quality_check"],
  dispatch: ["ready_for_dispatch", "dispatched", "pickup_ready"],
};

const filters = [
  ["open", "Open"],
  ["awaiting_review", "To quote"],
  ["waiting", "Waiting on customer"],
  ["production", "In production"],
  ["dispatch", "Dispatch"],
  ["on_hold", "On hold"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
  ["all", "All"],
] as const;

async function Queue({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  const staff = await requireStaffPage("orders");
  const sp = await searchParams;
  const filter = typeof sp.status === "string" ? sp.status : "open";
  const search = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const today = colomboToday();

  let q = db()
    .from("orders")
    .select("id, public_ref, status, contact_name, required_date, estimate_total_minor, created_at, payments(status), proofs(status)")
    .order("required_date")
    .limit(200);
  if (filter === "open") q = q.not("status", "in", "(completed,cancelled)");
  else if (groups[filter]) q = q.in("status", groups[filter]);
  else if (filter !== "all") q = q.eq("status", filter);
  if (search) {
    // PostgREST filter syntax: keep only characters that cannot break it.
    const s = search.replace(/[^\p{L}\p{N}@.+\- ]/gu, "");
    if (s) q = q.or(`public_ref.ilike.%${s}%,contact_name.ilike.%${s}%,contact_email.ilike.%${s}%,contact_phone.ilike.%${s}%`);
  }
  const { data } = await q;
  const orders = (data ?? []) as {
    id: string;
    public_ref: string;
    status: OrderStatus;
    contact_name: string;
    required_date: string;
    estimate_total_minor: number;
    payments: { status: string }[];
    proofs: { status: string }[];
  }[];
  const qs = (k: string) => `/admin/orders?status=${k}${search ? `&q=${encodeURIComponent(search)}` : ""}`;

  return (
    <>
      <PageHeader
        title="Orders"
        actions={
          can(staff.role, "export") ? (
            <a href={`/admin/orders/export?status=${filter}`} className="rounded-md border border-espresso px-4 py-2.5 text-label">
              Export CSV
            </a>
          ) : null
        }
      />
      <form className="mb-4 flex max-w-xl gap-2" role="search">
        <input type="hidden" name="status" value={filter} />
        <label className="sr-only" htmlFor="order-search">
          Search orders
        </label>
        <input id="order-search" name="q" defaultValue={search} placeholder="Reference, name, email or phone" className={input} />
        <button className="h-11 shrink-0 rounded-md bg-espresso px-4 text-label text-white">Search</button>
      </form>
      <Filters current={filter} items={filters.map(([key, label]) => ({ key, label, href: qs(key) }))} />
      {orders.length === 0 ? (
        <Empty>{search ? `No orders match “${search}”.` : "No orders here yet. New pre-orders appear as soon as customers submit them."}</Empty>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-beige bg-white">
          <table className="w-full text-left text-[15px]">
            <thead className="border-b border-beige text-caption text-taupe-deep">
              <tr>
                <th className="p-3">Reference</th>
                <th className="p-3">Customer</th>
                <th className="p-3">Status</th>
                <th className="p-3">Needed by</th>
                <th className="p-3 text-right">Estimate</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const receipt = o.payments.some((p) => p.status === "submitted");
                const changes = o.proofs.some((p) => p.status === "changes_requested");
                const overdue = o.required_date < today && !["delivered", "completed", "cancelled"].includes(o.status);
                return (
                  <tr key={o.id} className="border-b border-beige last:border-0">
                    <td className="p-3">
                      <Link href={`/admin/orders/${o.public_ref}`} className="font-semibold text-burgundy underline underline-offset-4">
                        {o.public_ref}
                      </Link>
                    </td>
                    <td className="p-3">{o.contact_name}</td>
                    <td className="p-3">
                      <span className="flex flex-wrap gap-1">
                        <Badge tone={needsAction.includes(o.status) ? "warning" : "neutral"}>{statusLabel[o.status]}</Badge>
                        {receipt && <Badge tone="info">Receipt to check</Badge>}
                        {changes && o.status === "revision_requested" && <Badge tone="error">Changes requested</Badge>}
                      </span>
                    </td>
                    <td className="p-3">
                      {day(o.required_date)}
                      {overdue && (
                        <Badge tone="error" className="ml-2">
                          Overdue
                        </Badge>
                      )}
                    </td>
                    <td className="p-3 text-right">{formatLkr(o.estimate_total_minor)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {orders.length === 200 && <p className="mt-3 text-caption text-taupe-deep">Showing the first 200. Narrow the filter or search.</p>}
    </>
  );
}
