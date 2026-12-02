import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { statusLabel, type OrderStatus } from "@/lib/orders/status";
import { db } from "@/lib/supabase/admin";
import { Card, Empty, PageHeader, Skeleton, day, when } from "../../ui";

export const metadata: Metadata = { title: "Proofs" };

/** Design proof queue (spec section 12): what to draw next and what is waiting on customers. */
export default function ProofsPage() {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <Proofs />
    </Suspense>
  );
}

type Row = {
  id: string;
  public_ref: string;
  status: OrderStatus;
  contact_name: string;
  required_date: string;
  updated_at: string;
  order_items: { id: string; product_name: string; quantity: number }[];
  proofs: { order_item_id: string; version: number; status: string; created_at: string }[];
  proof_decisions: { version: number; decision: string; comment: string | null; created_at: string }[];
};

async function Proofs() {
  await requireStaffPage("proofs");
  const { data } = await db()
    .from("orders")
    .select(
      "id, public_ref, status, contact_name, required_date, updated_at, order_items(id, product_name, quantity), proofs(order_item_id, version, status, created_at), proof_decisions(version, decision, comment, created_at)",
    )
    .in("status", ["design_preparation", "revision_requested", "awaiting_approval", "approved"])
    .order("required_date")
    .limit(200);
  const rows = (data ?? []) as unknown as Row[];
  const groups: { title: string; intro: string; statuses: OrderStatus[] }[] = [
    { title: "Changes requested", intro: "Customers asked for changes. Upload a new version.", statuses: ["revision_requested"] },
    { title: "First proof to prepare", intro: "Advance verified. Prepare the first proof.", statuses: ["design_preparation"] },
    { title: "Waiting for the customer", intro: "Proof shared. The customer has not decided yet.", statuses: ["awaiting_approval"] },
    { title: "Approved, ready for production", intro: "Every item is approved.", statuses: ["approved"] },
  ];

  return (
    <>
      <PageHeader title="Proofs" intro="Upload and track proofs on each order page. Every new version replaces the last and needs approving again." />
      {rows.length === 0 && <Empty>No orders need proofs right now.</Empty>}
      <div className="flex flex-col gap-8">
        {groups.map((g) => {
          const list = rows.filter((r) => g.statuses.includes(r.status));
          if (list.length === 0) return null;
          return (
            <section key={g.title} aria-labelledby={`g-${g.statuses[0]}`}>
              <h2 id={`g-${g.statuses[0]}`} style={{ fontSize: "var(--text-h4)" }}>
                {g.title} <span className="text-taupe-deep">({list.length})</span>
              </h2>
              <p className="mb-3 text-caption text-taupe-deep">{g.intro}</p>
              <div className="flex flex-col gap-3">
                {list.map((o) => {
                  const lastChange = [...o.proof_decisions]
                    .filter((d) => d.decision === "changes_requested")
                    .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
                  return (
                    <Card key={o.id}>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[15px]">
                        <p>
                          <Link href={`/admin/orders/${o.public_ref}`} className="font-semibold text-burgundy underline underline-offset-4">
                            {o.public_ref}
                          </Link>{" "}
                          {o.contact_name}
                        </p>
                        <span className="flex gap-2">
                          <Badge>{statusLabel[o.status]}</Badge>
                          <Badge tone="warning">Needed by {day(o.required_date)}</Badge>
                        </span>
                      </div>
                      <ul className="mt-2 text-caption">
                        {o.order_items.map((it) => {
                          const latest = o.proofs
                            .filter((p) => p.order_item_id === it.id)
                            .sort((a, b) => b.version - a.version)[0];
                          return (
                            <li key={it.id}>
                              {it.product_name} × {it.quantity}:{" "}
                              {latest ? `v${latest.version} ${latest.status.replace("_", " ")} (${when(latest.created_at)})` : "no proof yet"}
                            </li>
                          );
                        })}
                      </ul>
                      {o.status === "revision_requested" && lastChange?.comment && (
                        <p className="mt-2 rounded-md bg-beige/60 p-2 text-[15px]">“{lastChange.comment}”</p>
                      )}
                    </Card>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </>
  );
}
