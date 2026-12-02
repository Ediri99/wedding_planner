import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { PlatePreview } from "@/components/plate/plate-preview";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { getCatalogue } from "@/lib/catalogue-data";
import { formatLkr } from "@/lib/money";
import { authorisedOrderId } from "@/lib/orders/access";
import { amountDue, latestProofs, loadOrder, type OrderBundle } from "@/lib/orders/data";
import { designDetails } from "@/lib/orders/design";
import { stageIndex, stages, statusLabel } from "@/lib/orders/status";
import { AcceptQuoteButton, PaymentPending } from "./client-bits";
import { NoAccess } from "./no-access";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Colombo", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const date = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Order confirmation, tracking and next steps (spec sections 33 and 36). */
export default function OrderPage(props: PageProps<"/orders/[ref]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <OrderContent {...props} />
    </Suspense>
  );
}

async function OrderContent({ params, searchParams }: PageProps<"/orders/[ref]">) {
  await connection();
  const { ref } = await params;
  const sp = await searchParams;
  const id = await authorisedOrderId(ref);
  const b = id ? await loadOrder(id, { forCustomer: true }) : null;
  if (!b) return <NoAccess />;
  const { order } = b;
  const current = stageIndex(order.status, order.held_from);
  const cat = await getCatalogue();

  return (
    <div className="container-page py-10 lg:py-16">
      {sp.submitted && (
        <div role="status" className="mb-8 rounded-lg border border-success bg-white p-5">
          <p className="text-label text-success">Request received</p>
          <p className="mt-1 text-[15px]">
            Thank you. Nothing has been charged. We are checking availability for your date and will send your quotation
            to {order.contact_email}. Keep the email link to come back to this page from any device.
          </p>
        </div>
      )}
      {sp.payment === "returned" && order.status === "awaiting_advance" && (
        <div role="status" className="mb-8 rounded-lg border border-info bg-white p-5 text-[15px]">
          <PaymentPending />
          We are waiting for the payment provider to confirm your payment. This page updates on its own; you can also
          come back later.
        </div>
      )}

      <p className="text-caption text-taupe-deep">Order reference</p>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-sans text-[28px] font-semibold tracking-wide lg:text-[32px]">{order.public_ref}</h1>
        <Badge tone={order.status === "cancelled" ? "error" : order.status === "on_hold" ? "warning" : "neutral"}>
          {statusLabel[order.status]}
        </Badge>
      </div>

      <ol className="mt-8 grid grid-cols-1 gap-2 sm:grid-cols-7" aria-label="Order progress">
        {stages.map((s, i) => {
          const state = order.status === "cancelled" ? "todo" : i < current ? "done" : i === current ? "current" : "todo";
          return (
            <li
              key={s.title}
              aria-current={state === "current" ? "step" : undefined}
              className={
                "flex items-center gap-2 border-l-4 py-1 pl-3 text-caption sm:flex-col sm:items-start sm:border-l-0 sm:border-t-4 sm:pt-2 sm:pl-0 " +
                (state === "done" ? "border-gold text-espresso" : state === "current" ? "border-espresso font-semibold text-espresso" : "border-beige text-taupe-deep")
              }
            >
              <span className="sr-only">{state === "done" ? "Done: " : state === "current" ? "Current: " : "Upcoming: "}</span>
              {s.title}
            </li>
          );
        })}
      </ol>

      <div className="mt-10 grid-page gap-y-10">
        <div className="col-span-4 flex flex-col gap-10 lg:col-span-7">
          <NextStep b={b} />
          <section aria-labelledby="items-h">
            <h2 id="items-h" className="mb-4" style={{ fontSize: "var(--text-h4)" }}>
              Your designs
            </h2>
            <ul className="flex flex-col divide-y divide-beige border-y border-beige">
              {b.items.map((item) => (
                <li key={item.id} className="flex gap-4 py-5">
                  <PlatePreview config={item.config} options={cat.options} uid={`o-${item.id}`} label="" viewBox="16 16 368 368" className="aspect-square w-24 shrink-0 rounded-md bg-beige sm:w-32" />
                  <div className="flex-1">
                    <p className="text-label">
                      {item.product_name} {item.quantity > 1 && `× ${item.quantity}`}
                    </p>
                    <details className="mt-1 text-caption">
                      <summary className="cursor-pointer text-taupe-deep underline underline-offset-4">Design details</summary>
                      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                        {designDetails(item.config, cat.options).map((d) => (
                          <div key={d.label} className="contents">
                            <dt className="text-taupe-deep">{d.label}</dt>
                            <dd>{d.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </div>
                  <p className="text-[15px]">{formatLkr(item.line_total_minor)}</p>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-caption text-taupe-deep">
              Previews are an approximation of a handmade piece. Your proof shows the exact wording before we make it.
            </p>
          </section>

          <section aria-labelledby="timeline-h">
            <h2 id="timeline-h" className="mb-4" style={{ fontSize: "var(--text-h4)" }}>
              Timeline
            </h2>
            <ol className="flex flex-col gap-3 border-l border-beige pl-5">
              {[...b.events].reverse().map((e) => (
                <li key={e.id} className="text-[15px]">
                  <time className="block text-caption text-taupe-deep" dateTime={e.created_at}>
                    {dateTime(e.created_at)}
                  </time>
                  {e.message ?? (e.to_status ? statusLabel[e.to_status as keyof typeof statusLabel] : e.kind)}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="col-span-4 flex flex-col gap-6 lg:col-span-5">
          <MoneyPanel b={b} />
          <div className="rounded-lg border border-beige bg-white p-6 text-[15px]">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h5)" }}>
              {order.fulfilment === "delivery" ? "Delivery" : "Pickup"}
            </h2>
            {order.address ? (
              <p>
                {order.contact_name}
                <br />
                {order.address.line1}
                {order.address.line2 && (
                  <>
                    <br />
                    {order.address.line2}
                  </>
                )}
                <br />
                {order.address.city}, {order.address.district}
              </p>
            ) : (
              <p>{cat.settings.pickup.address}</p>
            )}
            {b.shipments.map((s) => (
              <p key={s.id} className="mt-3">
                {s.mode === "courier" ? `Sent by ${s.courier ?? "courier"}` : s.mode === "pickup" ? "Ready to collect" : "Hand delivery"}
                {s.tracking_ref && (
                  <>
                    <br />
                    Tracking number <strong>{s.tracking_ref}</strong>
                  </>
                )}
                {s.note && (
                  <>
                    <br />
                    {s.note}
                  </>
                )}
              </p>
            ))}
            <p className="mt-3 text-taupe-deep">Event {date(order.event_date)}</p>
            <p className="text-taupe-deep">Needed by {date(order.required_date)}</p>
          </div>
          <p className="text-caption text-taupe-deep">
            Questions? Email {cat.settings.supportEmail} with your reference {order.public_ref}.
          </p>
        </aside>
      </div>
    </div>
  );
}

function NextStep({ b }: { b: OrderBundle }) {
  const { order, quote } = b;
  const due = amountDue(b);
  const card = "rounded-lg border border-espresso/20 bg-white p-6";
  const latest = latestProofs(b.proofs);
  const lastPayment = [...b.payments].reverse().find((p) => p.status !== "cancelled");

  switch (order.status) {
    case "awaiting_review":
      return (
        <section className={card} aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            We are reviewing your request
          </h2>
          <p className="mt-2 text-[15px] text-taupe-deep">
            We check our calendar, materials and courier times for your date, then send a quotation. You pay nothing until
            you accept it.
          </p>
        </section>
      );
    case "quoted": {
      if (!quote) return null;
      const expired = new Date(quote.valid_until) <= new Date();
      return (
        <section className={card} aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            Your quotation is ready
          </h2>
          <p className="mt-1 text-caption text-taupe-deep">
            Version {quote.version} · valid until {dateTime(quote.valid_until)}
          </p>
          <QuoteTable quote={quote} />
          <p className="mt-3 text-[15px]">
            Proposed date: <strong>{date(quote.proposed_date)}</strong>. Includes {quote.revision_allowance} proof
            revision{quote.revision_allowance === 1 ? "" : "s"}.
          </p>
          {quote.note && <p className="mt-2 text-[15px] text-taupe-deep">{quote.note}</p>}
          <div className="mt-5">
            {expired ? (
              <p role="alert" className="text-[15px] text-warning">
                This quotation has expired. Email us with your reference and we will reissue it.
              </p>
            ) : (
              <AcceptQuoteButton refCode={order.public_ref} version={quote.version} />
            )}
          </div>
        </section>
      );
    }
    case "awaiting_advance":
    case "awaiting_balance": {
      const verifying = lastPayment?.status === "submitted";
      const rejected = lastPayment?.status === "rejected" ? lastPayment : null;
      return (
        <section className={card} aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            {order.status === "awaiting_advance" ? "Pay the advance to confirm" : "Your ring plate is ready: settle the balance"}
          </h2>
          {verifying ? (
            <p className="mt-2 text-[15px]">
              We received your bank receipt and are checking it against our statement. This is not yet a confirmed
              payment; we will email you once it is verified.
            </p>
          ) : (
            due && (
              <>
                {rejected && (
                  <p role="alert" className="mt-3 rounded-md border border-error p-3 text-[15px] text-error">
                    We could not verify your last receipt: {rejected.rejection_reason}
                  </p>
                )}
                <p className="mt-2 text-[15px]">
                  Amount due now: <strong>{formatLkr(due.amount)}</strong>
                </p>
                <ButtonLink href={`/orders/${order.public_ref}/pay?kind=${due.kind}`} size="lg" className="mt-4">
                  {due.kind === "advance" ? "Pay advance" : "Pay balance"}
                </ButtonLink>
              </>
            )
          )}
        </section>
      );
    }
    case "awaiting_approval":
    case "revision_requested":
    case "design_preparation": {
      const pending = b.items.filter((i) => latest.get(i.id)?.status === "current");
      return (
        <section className={card} aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            {pending.length ? "Your design proof is ready" : "We are preparing your proof"}
          </h2>
          {pending.length ? (
            <>
              <p className="mt-2 text-[15px]">Please check every name and date carefully before approving.</p>
              <ul className="mt-4 flex flex-col gap-2">
                {pending.map((i) => {
                  const p = latest.get(i.id)!;
                  return (
                    <li key={i.id}>
                      <ButtonLink href={`/orders/${order.public_ref}/proofs/${p.id}`}>
                        Review {i.product_name} proof, version {p.version}
                      </ButtonLink>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="mt-2 text-[15px] text-taupe-deep">
              {order.status === "revision_requested"
                ? "Thank you for your comments. We will share a revised proof soon."
                : "Your advance is confirmed. Our designer is preparing a proof with your exact wording."}
            </p>
          )}
        </section>
      );
    }
    case "on_hold":
    case "cancelled": {
      const reason = [...b.events].reverse().find((e) => e.to_status === order.status)?.message;
      return (
        <section className="rounded-lg border border-warning bg-white p-6" aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            {order.status === "on_hold" ? "Your order is on hold" : "This order was cancelled"}
          </h2>
          {reason && <p className="mt-2 text-[15px]">{reason}</p>}
          <p className="mt-2 text-[15px] text-taupe-deep">We will contact you about next steps, including any refund due.</p>
        </section>
      );
    }
    default:
      return (
        <section className={card} aria-labelledby="next-h">
          <h2 id="next-h" style={{ fontSize: "var(--text-h4)" }}>
            {statusLabel[order.status]}
          </h2>
          <p className="mt-2 text-[15px] text-taupe-deep">
            {
              {
                approved: "Your design is approved. We are preparing your ring plate.",
                in_production: "Your ring plate is being handmade.",
                quality_check: "We are inspecting lettering, date, holders, mirror edge and packaging.",
                ready_for_dispatch: "Paid in full. We are packing your order.",
                dispatched: "Your order is with the courier.",
                pickup_ready: "Your order is ready to collect.",
                delivered: "We hope your ring plate made your moment special.",
                completed: "Thank you for choosing Maison de Vows.",
              }[order.status as string]
            }
          </p>
        </section>
      );
  }
}

function QuoteTable({ quote }: { quote: NonNullable<OrderBundle["quote"]> }) {
  return (
    <dl className="mt-4 flex flex-col gap-1.5 text-[15px]">
      {quote.lines.map((l) => (
        <div key={l.label} className="flex justify-between gap-4">
          <dt className="text-taupe-deep">{l.label}</dt>
          <dd>{formatLkr(l.amount)}</dd>
        </div>
      ))}
      {quote.delivery_minor > 0 && (
        <div className="flex justify-between">
          <dt className="text-taupe-deep">Delivery</dt>
          <dd>{formatLkr(quote.delivery_minor)}</dd>
        </div>
      )}
      {quote.rush_minor > 0 && (
        <div className="flex justify-between">
          <dt className="text-taupe-deep">Rush</dt>
          <dd>{formatLkr(quote.rush_minor)}</dd>
        </div>
      )}
      {quote.discount_minor > 0 && (
        <div className="flex justify-between">
          <dt className="text-taupe-deep">Discount</dt>
          <dd>−{formatLkr(quote.discount_minor)}</dd>
        </div>
      )}
      <div className="mt-1 flex justify-between border-t border-beige pt-2 font-semibold">
        <dt>Total</dt>
        <dd>{formatLkr(quote.total_minor)}</dd>
      </div>
      <div className="flex justify-between">
        <dt>Advance</dt>
        <dd>{formatLkr(quote.advance_minor)}</dd>
      </div>
      <div className="flex justify-between text-taupe-deep">
        <dt>Balance before dispatch</dt>
        <dd>{formatLkr(quote.total_minor - quote.advance_minor)}</dd>
      </div>
    </dl>
  );
}

function MoneyPanel({ b }: { b: OrderBundle }) {
  const { order, money } = b;
  const paid = b.payments.filter((p) => p.status !== "cancelled");
  return (
    <div className="rounded-lg border border-beige bg-white p-6 text-[15px]">
      <h2 className="mb-3" style={{ fontSize: "var(--text-h5)" }}>
        {money ? "Payments" : "Estimate"}
      </h2>
      {money ? (
        <dl className="flex flex-col gap-1.5">
          <div className="flex justify-between">
            <dt className="text-taupe-deep">Total</dt>
            <dd>{formatLkr(money.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-taupe-deep">Paid and verified</dt>
            <dd>{formatLkr(money.credited)}</dd>
          </div>
          <div className="flex justify-between font-semibold">
            <dt>Outstanding</dt>
            <dd>{formatLkr(money.outstanding)}</dd>
          </div>
        </dl>
      ) : (
        <dl className="flex flex-col gap-1.5">
          <div className="flex justify-between">
            <dt className="text-taupe-deep">Estimated total</dt>
            <dd>{formatLkr(order.estimate_total_minor)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-taupe-deep">Estimated advance</dt>
            <dd>{formatLkr(order.estimate_advance_minor)}</dd>
          </div>
          <p className="mt-2 text-caption text-taupe-deep">Your quotation confirms the final figures.</p>
        </dl>
      )}
      {paid.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2 border-t border-beige pt-3 text-caption">
          {paid.map((p) => (
            <li key={p.id} className="flex justify-between gap-3">
              <span>
                {p.kind === "advance" ? "Advance" : "Balance"} · {p.method === "payhere" ? "online" : "bank transfer"}
              </span>
              <span>
                {formatLkr(p.verified_amount_minor ?? p.amount_minor)}{" "}
                <Badge tone={p.status === "verified" ? "success" : p.status === "rejected" || p.status === "failed" ? "error" : "info"}>
                  {{ pending: "Awaiting payment", submitted: "Checking", verified: "Verified", rejected: "Not verified", failed: "Failed", cancelled: "Cancelled" }[p.status]}
                </Badge>
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link href="/track" className="mt-4 inline-block text-caption text-burgundy underline underline-offset-4">
        Email me a link to this order
      </Link>
    </div>
  );
}
