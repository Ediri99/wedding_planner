import { audit, can, currentStaff } from "@/lib/admin/auth";
import { db } from "@/lib/supabase/admin";

/**
 * CSV export of the order queue (spec section 39), for the owner and
 * finance. Every export is written to the audit log (spec section 20).
 * Addresses and notes are left out; open the order for those.
 */
export async function GET(request: Request) {
  const staff = await currentStaff();
  if (!staff) return new Response("Please sign in again.", { status: 401 });
  if (!can(staff.role, "export")) return new Response("Your role does not allow exports.", { status: 403 });

  const status = new URL(request.url).searchParams.get("status") ?? "open";
  let q = db()
    .from("orders")
    .select(
      "public_ref, status, created_at, contact_name, contact_email, contact_phone, fulfilment, event_date, required_date, estimate_total_minor, quote:quotes!orders_current_quote_fk(version, status, total_minor, advance_minor), payments(status, verified_amount_minor)",
    )
    .order("created_at")
    .limit(5000);
  if (status === "open") q = q.not("status", "in", "(completed,cancelled)");
  else if (/^[a-z_]+$/.test(status) && status !== "all") q = q.eq("status", status);
  const { data, error } = await q;
  if (error) return new Response("Export failed.", { status: 500 });

  type Row = {
    public_ref: string;
    status: string;
    created_at: string;
    contact_name: string;
    contact_email: string;
    contact_phone: string;
    fulfilment: string;
    event_date: string;
    required_date: string;
    estimate_total_minor: number;
    quote: { version: number; status: string; total_minor: number; advance_minor: number } | null;
    payments: { status: string; verified_amount_minor: number | null }[];
  };
  const rows = (data ?? []) as unknown as Row[];
  // Neutralise spreadsheet formulas (CSV injection) as well as quoting.
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rupees = (minor: number | null | undefined) => (minor == null ? "" : (Number(minor) / 100).toFixed(0));
  const header = [
    "reference", "status", "created", "customer", "email", "phone", "fulfilment", "event_date", "required_date",
    "estimate_lkr", "quote_version", "quote_status", "quote_total_lkr", "advance_lkr", "verified_paid_lkr",
  ];
  const lines = rows.map((r) => {
    const paid = r.payments.filter((p) => p.status === "verified").reduce((s, p) => s + Number(p.verified_amount_minor ?? 0), 0);
    return [
      r.public_ref, r.status, r.created_at, r.contact_name, r.contact_email, r.contact_phone, r.fulfilment, r.event_date,
      r.required_date, rupees(r.estimate_total_minor), r.quote?.version, r.quote?.status, rupees(r.quote?.total_minor),
      rupees(r.quote?.advance_minor), rupees(paid),
    ]
      .map(cell)
      .join(",");
  });
  await audit(staff, "orders.export", "order", null, { filter: status, rows: rows.length });
  const date = new Date().toISOString().slice(0, 10);
  return new Response([header.join(","), ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orders-${status}-${date}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
