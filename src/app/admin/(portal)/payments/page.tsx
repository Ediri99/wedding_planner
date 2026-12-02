import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { formatLkr } from "@/lib/money";
import { db } from "@/lib/supabase/admin";
import { FileLink } from "../../action-form";
import { fileLink } from "../../actions";
import { Card, Empty, Filters, PageHeader, Skeleton, when } from "../../ui";

export const metadata: Metadata = { title: "Payments" };

/**
 * Payment verification queue (spec sections 11 and 13). Receipts are checked
 * against the bank statement on the order page, where the amount, bank
 * reference and time are recorded.
 */
export default function PaymentsPage(props: PageProps<"/admin/payments">) {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <Payments searchParams={props.searchParams} />
    </Suspense>
  );
}

type Row = {
  id: string;
  kind: "advance" | "balance";
  method: "bank_transfer" | "payhere";
  amount_minor: number;
  status: string;
  receipt_path: string | null;
  receipt_uploaded_at: string | null;
  verified_amount_minor: number | null;
  bank_reference: string | null;
  provider_ref: string | null;
  verified_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  order: { public_ref: string; contact_name: string } | null;
};

const views = {
  check: { label: "To check", statuses: ["submitted"] },
  verified: { label: "Verified", statuses: ["verified"] },
  rejected: { label: "Rejected or failed", statuses: ["rejected", "failed"] },
  pending: { label: "Requested, not paid", statuses: ["pending"] },
} as const;

async function Payments({ searchParams }: { searchParams: PageProps<"/admin/payments">["searchParams"] }) {
  await requireStaffPage("payments");
  const sp = await searchParams;
  const view = (typeof sp.view === "string" && sp.view in views ? sp.view : "check") as keyof typeof views;
  const { data } = await db()
    .from("payments")
    .select(
      "id, kind, method, amount_minor, status, receipt_path, receipt_uploaded_at, verified_amount_minor, bank_reference, provider_ref, verified_at, rejection_reason, created_at, order:orders(public_ref, contact_name)",
    )
    .in("status", [...views[view].statuses])
    .order(view === "check" ? "receipt_uploaded_at" : "created_at", { ascending: view === "check" })
    .limit(100);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <PageHeader
        title="Payments"
        intro="A receipt is not money. Verify each one against the bank statement before it counts towards the order."
      />
      <Filters current={view} items={Object.entries(views).map(([key, v]) => ({ key, label: v.label, href: `/admin/payments?view=${key}` }))} />
      {rows.length === 0 ? (
        <Empty>{view === "check" ? "No receipts are waiting. Nice work." : "Nothing here."}</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-wrap items-start justify-between gap-3 text-[15px]">
                <div>
                  <p>
                    <Link href={`/admin/orders/${p.order?.public_ref}`} className="font-semibold text-burgundy underline underline-offset-4">
                      {p.order?.public_ref}
                    </Link>{" "}
                    {p.order?.contact_name} · {p.kind} · {p.method === "bank_transfer" ? "bank transfer" : "PayHere"}
                  </p>
                  <p className="text-caption text-taupe-deep">
                    {p.receipt_uploaded_at ? `Receipt uploaded ${when(p.receipt_uploaded_at)}` : `Requested ${when(p.created_at)}`}
                    {p.verified_at && ` · verified ${when(p.verified_at)}`}
                    {p.bank_reference && ` · bank ref ${p.bank_reference}`}
                    {p.provider_ref && ` · provider ref ${p.provider_ref}`}
                    {p.rejection_reason && ` · ${p.rejection_reason}`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-label">
                    {formatLkr(p.verified_amount_minor ?? p.amount_minor)}
                    {p.verified_amount_minor !== null && p.verified_amount_minor !== p.amount_minor && (
                      <span className="block text-caption text-warning">requested {formatLkr(p.amount_minor)}</span>
                    )}
                  </span>
                  <Badge tone={p.status === "verified" ? "success" : p.status === "submitted" ? "info" : p.status === "pending" ? "neutral" : "error"}>
                    {p.status}
                  </Badge>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-4">
                {p.receipt_path && <FileLink open={fileLink.bind(null, "receipts", p.receipt_path)} label="Open receipt" />}
                {p.status === "submitted" && (
                  <Link href={`/admin/orders/${p.order?.public_ref}`} className="text-label text-burgundy underline underline-offset-4">
                    Verify or reject on the order
                  </Link>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
