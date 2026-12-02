import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { getSettings } from "@/lib/catalogue-data";
import { formatLkr } from "@/lib/money";
import { authorisedOrderId } from "@/lib/orders/access";
import { amountDue, loadOrder } from "@/lib/orders/data";
import { payhereConfig } from "@/lib/payments/payhere";
import { NoAccess } from "../no-access";
import { PayOptions } from "./pay-options";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

/** Advance or balance payment (spec section 32). */
export default function PayPage(props: PageProps<"/orders/[ref]/pay">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <PayContent {...props} />
    </Suspense>
  );
}

async function PayContent({ params, searchParams }: PageProps<"/orders/[ref]/pay">) {
  const { ref } = await params;
  const sp = await searchParams;
  const id = await authorisedOrderId(ref);
  const b = id ? await loadOrder(id, { forCustomer: true }) : null;
  if (!b) return <NoAccess />;
  const due = amountDue(b);
  const verifying = b.payments.some((p) => p.status === "submitted");
  const back = (
    <Link href={`/orders/${ref}`} className="text-label text-burgundy underline underline-offset-4">
      Back to your order
    </Link>
  );

  if (!due || !b.quote || verifying) {
    return (
      <div className="container-page py-16">
        <h1 className="mb-4" style={{ fontSize: "var(--text-h3)" }}>
          {verifying ? "We are checking your receipt" : "Nothing to pay right now"}
        </h1>
        <p className="mb-6 text-taupe-deep">
          {verifying
            ? "We will confirm by email once the payment is verified against our bank statement."
            : "We will let you know when a payment is due."}
        </p>
        {back}
      </div>
    );
  }

  const gateway = payhereConfig();
  const reference = `${ref}-${due.kind === "advance" ? "A" : "B"}`;
  return (
    <div className="container-page max-w-3xl py-10 lg:py-16">
      {back}
      <h1 className="mt-4 mb-2">{due.kind === "advance" ? "Pay your advance" : "Pay your balance"}</h1>
      <p className="mb-8 text-taupe-deep">
        Quotation version {b.quote.version} accepted · reference {ref}
      </p>
      {sp.cancelled && (
        <p role="status" className="mb-6 rounded-md border border-warning bg-white p-4 text-[15px] text-warning">
          Online payment was cancelled. Nothing was charged. You can try again or pay by bank transfer.
        </p>
      )}
      <dl className="mb-8 flex flex-col gap-2 rounded-lg border border-beige bg-white p-6 text-[15px]">
        <div className="flex justify-between">
          <dt className="text-taupe-deep">Order total</dt>
          <dd>{formatLkr(b.quote.total_minor)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-taupe-deep">Paid and verified</dt>
          <dd>{formatLkr(b.money?.credited ?? 0)}</dd>
        </div>
        <div className="flex justify-between border-t border-beige pt-2 text-[18px] font-semibold">
          <dt>{due.kind === "advance" ? "Advance due now" : "Balance due now"}</dt>
          <dd>{formatLkr(due.amount)}</dd>
        </div>
        {due.kind === "advance" && (
          <div className="flex justify-between text-taupe-deep">
            <dt>Balance before dispatch</dt>
            <dd>{formatLkr(b.quote.total_minor - b.quote.advance_minor)}</dd>
          </div>
        )}
      </dl>
      <PayOptions
        refCode={ref}
        kind={due.kind}
        amount={formatLkr(due.amount)}
        reference={reference}
        bank={(await getSettings()).bank}
        gateway={gateway ? gateway.mode : null}
      />
    </div>
  );
}
