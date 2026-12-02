import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { can, requireStaffPage } from "@/lib/admin/auth";
import { formatLkr } from "@/lib/money";
import { statusLabel, type OrderStatus } from "@/lib/orders/status";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../action-form";
import { resendEmail } from "../actions";
import { Card, Empty, PageHeader, Skeleton, colomboToday, day, input, label, when } from "../ui";

export const metadata: Metadata = { title: "Dashboard" };

/** Dashboard (spec sections 13 and 37): deadlines, pending checks and money, by role. */
export default function Dashboard(props: PageProps<"/admin">) {
  return (
    <Suspense fallback={<Skeleton rows={6} />}>
      <DashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}

const CLOSED = "(completed,cancelled,delivered)";

async function DashboardContent({ searchParams }: { searchParams: PageProps<"/admin">["searchParams"] }) {
  const staff = await requireStaffPage("dashboard");
  const sp = await searchParams;
  const today = colomboToday();
  const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 14 * 86400000).toISOString().slice(0, 10);

  const [statusRows, receipts, deadlines, activity, failed] = await Promise.all([
    db().from("orders").select("status").not("status", "in", "(completed,cancelled)"),
    db().from("payments").select("id", { count: "exact", head: true }).eq("status", "submitted"),
    db()
      .from("orders")
      .select("public_ref, status, contact_name, required_date")
      .not("status", "in", CLOSED)
      .lte("required_date", soon)
      .order("required_date")
      .limit(10),
    db()
      .from("order_events")
      .select("id, message, to_status, actor, created_at, internal, order:orders(public_ref)")
      .order("created_at", { ascending: false })
      .limit(12),
    db()
      .from("notifications")
      .select("id, template, recipient, last_error, created_at, order:orders(public_ref)")
      .eq("state", "failed")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const counts = new Map<string, number>();
  for (const r of (statusRows.data ?? []) as { status: OrderStatus }[]) counts.set(r.status, (counts.get(r.status) ?? 0) + 1);
  const n = (...s: OrderStatus[]) => s.reduce((t, x) => t + (counts.get(x) ?? 0), 0);

  const tiles = [
    { label: "To quote", value: n("awaiting_review"), href: "/admin/orders?status=awaiting_review", show: can(staff.role, "quotes") },
    { label: "Receipts to check", value: receipts.count ?? 0, href: "/admin/payments", show: can(staff.role, "payments") },
    { label: "Proofs to prepare", value: n("design_preparation", "revision_requested"), href: "/admin/proofs", show: can(staff.role, "proofs") },
    { label: "Waiting on customer", value: n("quoted", "awaiting_advance", "awaiting_approval", "awaiting_balance"), href: "/admin/orders?status=waiting", show: true },
    { label: "In production", value: n("approved", "in_production", "quality_check"), href: "/admin/orders?status=production", show: true },
    { label: "Ready or on its way", value: n("ready_for_dispatch", "dispatched", "pickup_ready"), href: "/admin/orders?status=dispatch", show: true },
  ].filter((t) => t.show);

  const deadlineRows = (deadlines.data ?? []) as { public_ref: string; status: OrderStatus; contact_name: string; required_date: string }[];
  const events = (activity.data ?? []) as unknown as {
    id: string;
    message: string | null;
    to_status: OrderStatus | null;
    actor: string;
    created_at: string;
    internal: boolean;
    order: { public_ref: string } | null;
  }[];
  const failedEmails = (failed.data ?? []) as unknown as {
    id: string;
    template: string;
    last_error: string | null;
    created_at: string;
    order: { public_ref: string } | null;
  }[];

  return (
    <>
      <PageHeader
        title="Dashboard"
        intro={`Welcome back, ${staff.name}. Dates are Sri Lanka time.`}
        actions={
          can(staff.role, "orders") ? (
            <Link href="/admin/orders" className="rounded-md bg-espresso px-4 py-2.5 text-label text-white">
              Open order queue
            </Link>
          ) : null
        }
      />
      {sp.denied && (
        <p role="alert" className="mb-6 rounded-md border border-warning bg-white p-3 text-[15px] text-warning">
          Your role does not include that page. Ask the owner if you need it.
        </p>
      )}

      <ul className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map((t) => (
          <li key={t.label}>
            <Link href={t.href} className="block rounded-lg border border-beige bg-white p-4 hover:border-taupe">
              <span className="block font-serif text-[34px] leading-none">{t.value}</span>
              <span className="mt-1 block text-caption text-taupe-deep">{t.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Upcoming deadlines">
          {deadlineRows.length === 0 ? (
            <p className="text-[15px] text-taupe-deep">Nothing is due in the next two weeks.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-beige text-[15px]">
              {deadlineRows.map((o) => {
                const overdue = o.required_date < today;
                return (
                  <li key={o.public_ref} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <Link href={`/admin/orders/${o.public_ref}`} className="font-semibold text-burgundy underline underline-offset-4">
                        {o.public_ref}
                      </Link>{" "}
                      {o.contact_name}
                    </span>
                    <span className="flex flex-wrap items-center gap-2">
                      <Badge>{statusLabel[o.status]}</Badge>
                      <Badge tone={overdue ? "error" : "warning"}>
                        {overdue ? `Overdue, ${day(o.required_date)}` : `Due ${day(o.required_date)}`}
                      </Badge>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        {can(staff.role, "payments") && (
          <Money from={typeof sp.from === "string" ? sp.from : undefined} to={typeof sp.to === "string" ? sp.to : undefined} today={today} />
        )}

        <Card title="Recent activity">
          {events.length === 0 ? (
            <Empty>No activity yet. New requests appear here as they arrive.</Empty>
          ) : (
            <ol className="flex flex-col gap-2 text-caption">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="text-taupe-deep">
                    {when(e.created_at)} · {e.actor}
                  </span>{" "}
                  {e.order && (
                    <Link href={`/admin/orders/${e.order.public_ref}`} className="text-burgundy underline underline-offset-4">
                      {e.order.public_ref}
                    </Link>
                  )}
                  {e.internal && <Badge className="ml-2">internal</Badge>}
                  <br />
                  {e.message || (e.to_status ? `Moved to ${statusLabel[e.to_status].toLowerCase()}` : "")}
                </li>
              ))}
            </ol>
          )}
        </Card>

        {failedEmails.length > 0 && (
          <Card title="Emails that failed">
            <ul className="flex flex-col gap-3 text-[15px]">
              {failedEmails.map((f) => (
                <li key={f.id} className="border-b border-beige pb-3 last:border-0">
                  <p>
                    {f.template.replace(/_/g, " ")} · {f.order?.public_ref} · {when(f.created_at)}
                  </p>
                  <p className="text-caption text-taupe-deep">{f.last_error}</p>
                  <ActionForm action={resendEmail.bind(null, f.id)} submit="Resend with a new link" variant="secondary" className="mt-2 flex flex-col gap-2" />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}

/**
 * Cash collected is money actually verified in the period, kept apart from
 * booked sales (quotes accepted) and from balances still outstanding.
 */
async function Money({ from, to, today }: { from?: string; to?: string; today: string }) {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  const start = from && iso.test(from) ? from : `${today.slice(0, 8)}01`;
  const end = to && iso.test(to) ? to : today;
  // Sri Lanka is UTC+05:30 all year.
  const startTs = new Date(`${start}T00:00:00+05:30`).toISOString();
  const endTs = new Date(Date.parse(`${end}T00:00:00+05:30`) + 86400000).toISOString();

  const [cash, booked, open] = await Promise.all([
    db().from("payments").select("verified_amount_minor, method").eq("status", "verified").gte("verified_at", startTs).lt("verified_at", endTs),
    db().from("quotes").select("total_minor").eq("status", "accepted").gte("accepted_at", startTs).lt("accepted_at", endTs),
    db()
      .from("orders")
      .select("id, quote:quotes!orders_current_quote_fk(total_minor, status), payments(status, verified_amount_minor)")
      .not("status", "in", "(completed,cancelled)"),
  ]);
  const sum = (xs: number[]) => xs.reduce((a, b) => a + Number(b), 0);
  const cashRows = (cash.data ?? []) as { verified_amount_minor: number; method: string }[];
  const cashTotal = sum(cashRows.map((r) => r.verified_amount_minor));
  const bank = sum(cashRows.filter((r) => r.method === "bank_transfer").map((r) => r.verified_amount_minor));
  const bookedTotal = sum(((booked.data ?? []) as { total_minor: number }[]).map((q) => q.total_minor));
  const openRows = (open.data ?? []) as unknown as {
    quote: { total_minor: number; status: string } | null;
    payments: { status: string; verified_amount_minor: number | null }[];
  }[];
  const outstanding = sum(
    openRows
      .filter((o) => o.quote?.status === "accepted")
      .map((o) =>
        Math.max(0, Number(o.quote!.total_minor) - sum(o.payments.filter((p) => p.status === "verified").map((p) => p.verified_amount_minor ?? 0))),
      ),
  );

  return (
    <Card title="Money">
      <form className="mb-4 flex flex-wrap items-end gap-3">
        <label className={label}>
          From
          <input type="date" name="from" defaultValue={start} className={input} />
        </label>
        <label className={label}>
          To
          <input type="date" name="to" defaultValue={end} className={input} />
        </label>
        <button className="h-11 rounded-md border border-espresso px-4 text-label">Show</button>
      </form>
      <dl className="grid grid-cols-2 gap-4 text-[15px] sm:grid-cols-3">
        <div>
          <dt className="text-caption text-taupe-deep">Cash collected</dt>
          <dd className="font-serif text-[26px]">{formatLkr(cashTotal)}</dd>
          <dd className="text-caption text-taupe-deep">
            Bank {formatLkr(bank)} · online {formatLkr(cashTotal - bank)}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-taupe-deep">Booked sales</dt>
          <dd className="font-serif text-[26px]">{formatLkr(bookedTotal)}</dd>
          <dd className="text-caption text-taupe-deep">Quotes accepted in this period</dd>
        </div>
        <div>
          <dt className="text-caption text-taupe-deep">Outstanding now</dt>
          <dd className="font-serif text-[26px]">{formatLkr(outstanding)}</dd>
          <dd className="text-caption text-taupe-deep">Unpaid on accepted quotes</dd>
        </div>
      </dl>
      <p className="mt-4 text-caption text-taupe-deep">
        Refunds and contribution after costs come with materials costing (phase 2). Until then, record a refund as an
        internal note on the order.
      </p>
    </Card>
  );
}
