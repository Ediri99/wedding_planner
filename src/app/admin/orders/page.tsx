import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { formatLkr } from "@/lib/money";
import { statusLabel, type OrderStatus } from "@/lib/orders/status";
import { db } from "@/lib/supabase/admin";
import { signOut } from "../actions";

export const metadata: Metadata = { title: "Orders", robots: { index: false } };

/**
 * Interim order queue for testing the order flow. The full admin dashboard
 * (spec sections 37 to 40) replaces this in the admin stage.
 */
export default function AdminOrdersPage(props: PageProps<"/admin/orders">) {
  return (
    <div className="container-page py-10">
      <Suspense fallback={<p className="text-taupe-deep">Loading orders…</p>}>
        <Queue searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

const needsAction: OrderStatus[] = ["awaiting_review", "awaiting_advance", "design_preparation", "revision_requested", "approved", "in_production", "quality_check", "awaiting_balance", "ready_for_dispatch"];

async function Queue({ searchParams }: { searchParams: PageProps<"/admin/orders">["searchParams"] }) {
  const staff = await requireStaffPage();
  const sp = await searchParams;
  const filter = typeof sp.status === "string" ? sp.status : "open";
  let q = db()
    .from("orders")
    .select("id, public_ref, status, contact_name, required_date, estimate_total_minor, created_at, payments(status)")
    .order("required_date")
    .limit(200);
  if (filter === "open") q = q.not("status", "in", "(completed,cancelled)");
  else if (filter !== "all") q = q.eq("status", filter);
  const { data } = await q;
  const orders = (data ?? []) as {
    id: string;
    public_ref: string;
    status: OrderStatus;
    contact_name: string;
    required_date: string;
    estimate_total_minor: number;
    payments: { status: string }[];
  }[];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <h1 style={{ fontSize: "var(--text-h2)" }}>Orders</h1>
        <form action={signOut} className="flex items-center gap-3 text-caption text-taupe-deep">
          Signed in as {staff.name} ({staff.role})
          <button className="text-burgundy underline underline-offset-4">Sign out</button>
        </form>
      </div>
      <nav aria-label="Filter" className="mb-6 flex flex-wrap gap-3 text-label">
        {[
          ["open", "Open"],
          ["awaiting_review", "To quote"],
          ["awaiting_advance", "Awaiting advance"],
          ["awaiting_balance", "Awaiting balance"],
          ["all", "All"],
        ].map(([k, label]) => (
          <Link
            key={k}
            href={`/admin/orders?status=${k}`}
            aria-current={filter === k ? "page" : undefined}
            className={filter === k ? "rounded-md bg-espresso px-3 py-1.5 text-white" : "rounded-md border border-taupe/50 px-3 py-1.5"}
          >
            {label}
          </Link>
        ))}
      </nav>
      {orders.length === 0 ? (
        <p className="text-taupe-deep">No orders here.</p>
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
                      </span>
                    </td>
                    <td className="p-3">{o.required_date}</td>
                    <td className="p-3 text-right">{formatLkr(o.estimate_total_minor)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
