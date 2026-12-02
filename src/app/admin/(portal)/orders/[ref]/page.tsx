import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { PlatePreview } from "@/components/plate/plate-preview";
import { Badge } from "@/components/ui/badge";
import { can, requireStaffPage } from "@/lib/admin/auth";
import { getCatalogue } from "@/lib/catalogue-data";
import { formatLkr } from "@/lib/money";
import { latestProofs, loadOrder, orderIdByRef } from "@/lib/orders/data";
import { designDetails } from "@/lib/orders/design";
import { moveLabel, nextMoves, statusLabel } from "@/lib/orders/status";
import { ActionForm, FileLink } from "../../../action-form";
import {
  addNote,
  fileLink,
  issueQuote,
  rejectPayment,
  transitionOrder,
  uploadProof,
  verifyPayment,
} from "../../../actions";
import { Skeleton } from "../../../ui";

export const metadata: Metadata = { title: "Order" };

const input = "h-11 w-full rounded-md border border-taupe bg-white px-3 text-[15px]";
const label = "flex flex-col gap-1 text-caption";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Colombo", dateStyle: "medium", timeStyle: "short" });

export default function AdminOrderPage(props: PageProps<"/admin/orders/[ref]">) {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <Workspace params={props.params} />
    </Suspense>
  );
}

async function Workspace({ params }: { params: PageProps<"/admin/orders/[ref]">["params"] }) {
  await connection();
  const staff = await requireStaffPage("orders");
  const { ref } = await params;
  const id = await orderIdByRef(ref);
  const b = id ? await loadOrder(id, { forCustomer: false }) : null;
  if (!b) return <p>Order not found.</p>;
  const { order, quote } = b;
  const { settings, options } = await getCatalogue();
  const latest = latestProofs(b.proofs);
  const canQuote = can(staff.role, "quotes") && ["awaiting_review", "quoted", "awaiting_advance"].includes(order.status);
  const canProof = can(staff.role, "proofs") && ["design_preparation", "awaiting_approval", "revision_requested", "approved"].includes(order.status);
  const canPay = can(staff.role, "payments");
  const canMove = can(staff.role, "fulfilment");
  const isOwner = staff.role === "owner";
  // Customer records restrict personal data by role (spec section 13): designers see names only.
  const seesContact = staff.role !== "designer";
  const moves = canMove ? nextMoves(order.status, order.fulfilment) : [];
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-8">
      <div>
        <Link href="/admin/orders" className="text-caption text-burgundy underline underline-offset-4">
          Back to orders
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 style={{ fontSize: "var(--text-h2)" }}>{order.public_ref}</h1>
          <Badge tone="warning">{statusLabel[order.status]}</Badge>
          <span className="text-caption text-taupe-deep">version {order.version}</span>
        </div>
        <p className="mt-2 text-[15px]">
          {order.contact_name}
          {seesContact && (
            <>
              {" "}
              · {order.contact_email} · {order.contact_phone} ·{" "}
              {order.fulfilment === "delivery" && order.address
                ? `${order.address.line1}${order.address.line2 ? `, ${order.address.line2}` : ""}, ${order.address.city}, ${order.address.district}`
                : "Pickup"}
            </>
          )}
          {!seesContact && ` · ${order.fulfilment === "delivery" ? "Delivery" : "Pickup"}`}
        </p>
        <p className="text-[15px] text-taupe-deep">
          Event {order.event_date} · needed by {order.required_date}
          {order.customer_note && ` · Note: ${order.customer_note}`}
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="flex flex-col gap-4">
          <h2 style={{ fontSize: "var(--text-h4)" }}>Items and proofs</h2>
          {b.items.map((item) => {
            const proofs = b.proofs.filter((p) => p.order_item_id === item.id).sort((x, y) => y.version - x.version);
            const lp = latest.get(item.id);
            return (
              <article key={item.id} className="rounded-lg border border-beige bg-white p-4">
                <div className="flex gap-4">
                  <PlatePreview config={item.config} options={options} uid={`a-${item.id}`} label="" viewBox="16 16 368 368" className="aspect-square w-28 shrink-0 rounded bg-beige" />
                  <div className="flex-1 text-[15px]">
                    <p className="text-label">
                      {item.product_code} {item.product_name} × {item.quantity} · {formatLkr(item.line_total_minor)}
                    </p>
                    <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 text-caption">
                      {designDetails(item.config, options).map((d) => (
                        <div key={d.label} className="contents">
                          <dt className="text-taupe-deep">{d.label}</dt>
                          <dd>{d.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
                {proofs.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-1 border-t border-beige pt-3 text-caption">
                    {proofs.map((p) => {
                      const d = b.decisions.find((x) => x.proof_id === p.id);
                      return (
                        <li key={p.id} className="flex flex-wrap items-center gap-2">
                          <FileLink open={fileLink.bind(null, "proofs", p.file_path)} label={`Proof v${p.version}`} />
                          <Badge tone={p.status === "approved" ? "success" : p.status === "changes_requested" ? "error" : "neutral"}>{p.status}</Badge>
                          {d?.comment && <span>“{d.comment}”</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
                {canProof && (
                  <ActionForm action={uploadProof.bind(null, item.id)} submit={lp ? `Upload proof v${lp.version + 1}` : "Upload proof v1"} variant="secondary" className="mt-3 flex flex-col gap-2">
                    <input name="file" type="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="text-caption" />
                    <input name="note" placeholder="Note to customer (optional)" className={input} />
                  </ActionForm>
                )}
              </article>
            );
          })}
        </section>

        <section className="flex flex-col gap-6">
          <div className="rounded-lg border border-beige bg-white p-4">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h4)" }}>
              Quotation
            </h2>
            {quote ? (
              <p className="text-[15px]">
                v{quote.version} ({quote.status}) · total {formatLkr(quote.total_minor)} · advance {formatLkr(quote.advance_minor)} ·
                date {quote.proposed_date} · valid until {when(quote.valid_until)}
              </p>
            ) : (
              <p className="text-[15px] text-taupe-deep">
                Estimate {formatLkr(order.estimate_total_minor)}, advance {formatLkr(order.estimate_advance_minor)}. No quote yet.
              </p>
            )}
            {b.money && (
              <p className="mt-1 text-[15px]">
                Verified {formatLkr(b.money.credited)} · outstanding <strong>{formatLkr(b.money.outstanding)}</strong>
              </p>
            )}
            {canQuote && (
              <ActionForm action={issueQuote.bind(null, order.id, order.version)} submit={quote ? "Reissue quotation" : "Issue quotation"} className="mt-4 grid grid-cols-2 gap-3">
                <p className="col-span-2 text-caption text-taupe-deep">
                  Check capacity, materials and courier time first. Items subtotal {formatLkr(b.items.reduce((s, i) => s + i.line_total_minor, 0))}. Amounts in rupees.
                </p>
                <label className={label}>
                  Delivery (LKR)
                  <input name="delivery" type="number" min={0} step={1} defaultValue={order.estimate_delivery_minor / 100} className={input} />
                </label>
                <label className={label}>
                  Rush fee (LKR)
                  <input name="rush" type="number" min={0} step={1} defaultValue={0} className={input} />
                </label>
                <label className={label}>
                  Discount (LKR)
                  <input name="discount" type="number" min={0} step={1} defaultValue={0} className={input} />
                </label>
                <label className={label}>
                  Advance (LKR)
                  <input name="advance" type="number" min={0} step={1} defaultValue={order.estimate_advance_minor / 100} className={input} />
                </label>
                <label className={label}>
                  Proposed date
                  <input name="proposedDate" type="date" required min={today} defaultValue={order.required_date} className={input} />
                </label>
                <label className={label}>
                  Valid for (days)
                  <input name="validDays" type="number" min={1} max={30} defaultValue={settings.quoteValidDays} className={input} />
                </label>
                <label className={label}>
                  Revisions included
                  <input name="revisions" type="number" min={0} max={10} defaultValue={settings.revisionAllowance} className={input} />
                </label>
                <label className={`${label} col-span-2`}>
                  Note to customer
                  <input name="note" className={input} />
                </label>
              </ActionForm>
            )}
          </div>

          <div className="rounded-lg border border-beige bg-white p-4">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h4)" }}>
              Payments
            </h2>
            {b.payments.length === 0 && <p className="text-[15px] text-taupe-deep">None yet.</p>}
            <ul className="flex flex-col gap-4">
              {b.payments.map((p) => (
                <li key={p.id} className="border-b border-beige pb-4 text-[15px] last:border-0">
                  <p>
                    {p.kind} · {p.method} · {formatLkr(p.amount_minor)} <Badge>{p.status}</Badge>
                  </p>
                  <p className="text-caption text-taupe-deep">
                    Created {when(p.created_at)}
                    {p.provider_ref && ` · provider ref ${p.provider_ref}`}
                    {p.bank_reference && ` · bank ref ${p.bank_reference}`}
                    {p.verified_amount_minor !== null && ` · verified ${formatLkr(p.verified_amount_minor)}`}
                    {p.rejection_reason && ` · rejected: ${p.rejection_reason}`}
                  </p>
                  {p.receipt_path && canPay && <FileLink open={fileLink.bind(null, "receipts", p.receipt_path)} label="Open receipt" />}
                  {p.status === "submitted" && canPay && (
                    <div className="mt-3 grid gap-4 sm:grid-cols-2">
                      <ActionForm action={verifyPayment.bind(null, p.id)} submit="Verify against statement">
                        <label className={label}>
                          Amount on statement (LKR)
                          <input name="amount" type="number" min={1} step={1} required defaultValue={p.amount_minor / 100} className={input} />
                        </label>
                        <label className={label}>
                          Bank reference
                          <input name="bankReference" required className={input} />
                        </label>
                        <label className={label}>
                          Paid at
                          <input name="paidAt" type="datetime-local" required className={input} />
                        </label>
                      </ActionForm>
                      <ActionForm action={rejectPayment.bind(null, p.id)} submit="Reject receipt" variant="secondary">
                        <label className={label}>
                          Reason the customer will see
                          <input name="reason" required placeholder="Receipt unreadable / amount not on statement" className={input} />
                        </label>
                      </ActionForm>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {(canMove || isOwner) && (
          <div className="rounded-lg border border-beige bg-white p-4">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h4)" }}>
              Move order
            </h2>
            {b.shipments.length > 0 && (
              <ul className="mb-4 flex flex-col gap-1 text-caption">
                {b.shipments.map((sh) => (
                  <li key={sh.id}>
                    {sh.mode === "courier" ? `Dispatched by ${sh.courier ?? "courier"}` : "Ready for pickup"}
                    {sh.tracking_ref && `, tracking ${sh.tracking_ref}`} · {sh.created_by}
                  </li>
                ))}
              </ul>
            )}
            <div className="flex flex-col gap-4">
              {moves.map((to) => (
                <ActionForm key={to} action={transitionOrder.bind(null, order.id, order.version)} submit={moveLabel[to] ?? to}>
                  <input type="hidden" name="to" value={to} />
                  {to === "dispatched" && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input name="courier" required placeholder="Courier (e.g. Domex, Pronto)" className={input} />
                      <input name="tracking" placeholder="Tracking number" className={input} />
                    </div>
                  )}
                  {(to === "dispatched" || to === "pickup_ready") && (
                    <input name="shipmentNote" placeholder="Note for the customer (optional)" className={input} />
                  )}
                  {(to === "dispatched" || to === "pickup_ready") && isOwner && b.money && b.money.outstanding > 0 && (
                    <>
                      <label className="flex gap-2 text-caption">
                        <input type="checkbox" name="exception" /> Owner-authorised exception: dispatch before balance is verified
                      </label>
                      <input name="reason" placeholder="Why the exception is authorised" className={input} />
                    </>
                  )}
                </ActionForm>
              ))}
              {order.status === "on_hold" ? (
                <ActionForm action={transitionOrder.bind(null, order.id, order.version)} submit={`Resume (${statusLabel[order.held_from!]})`}>
                  <input type="hidden" name="to" value="resume" />
                </ActionForm>
              ) : (
                !["completed", "cancelled"].includes(order.status) && (
                  <ActionForm action={transitionOrder.bind(null, order.id, order.version)} submit="Put on hold" variant="secondary">
                    <input type="hidden" name="to" value="on_hold" />
                    <input name="reason" required placeholder="Reason (shown to customer)" className={input} />
                  </ActionForm>
                )
              )}
              {isOwner && !["completed", "cancelled", "delivered"].includes(order.status) && (
                <ActionForm
                  action={transitionOrder.bind(null, order.id, order.version)}
                  submit="Cancel order"
                  variant="secondary"
                  confirm="Cancel this order? Record any refund separately."
                >
                  <input type="hidden" name="to" value="cancelled" />
                  <input name="reason" required placeholder="Reason and refund assessment (shown to customer)" className={input} />
                </ActionForm>
              )}
            </div>
          </div>

          )}

          <div className="rounded-lg border border-beige bg-white p-4">
            <h2 className="mb-3" style={{ fontSize: "var(--text-h4)" }}>
              Timeline
            </h2>
            <ActionForm action={addNote.bind(null, order.id)} submit="Add internal note" variant="secondary" className="mb-4 flex flex-col gap-2">
              <input name="note" placeholder="Private to staff" className={input} />
            </ActionForm>
            <ol className="flex flex-col gap-2 text-caption">
              {[...b.events].reverse().map((e) => (
                <li key={e.id}>
                  <span className="text-taupe-deep">{when(e.created_at)} · {e.actor}</span>
                  {e.internal && <Badge className="ml-2">internal</Badge>}
                  <br />
                  {e.from_status && e.to_status ? `${e.from_status} → ${e.to_status}. ` : ""}
                  {e.message}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}
