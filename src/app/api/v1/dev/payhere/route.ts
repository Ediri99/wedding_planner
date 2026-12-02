import { NextResponse, type NextRequest } from "next/server";
import { checkoutHash, notifySignature, parseAmount, payhereConfig } from "@/lib/payments/payhere";
import { site } from "@/lib/site";

/**
 * LOCAL DEVELOPMENT ONLY. Stands in for PayHere's hosted checkout when no
 * merchant credentials are set, so the full online-payment path (signed
 * checkout form, signed server notification, idempotent credit) can be
 * tested without an account. Returns 404 in production or once real
 * credentials exist.
 */
export async function POST(request: NextRequest) {
  const cfg = payhereConfig();
  if (!cfg || cfg.mode !== "simulator" || process.env.NODE_ENV === "production") {
    return new NextResponse("Not found", { status: 404 });
  }
  const form = await request.formData();
  const f: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") f[k] = v;

  const minor = parseAmount(f.amount ?? "");
  if (minor === null || f.hash !== checkoutHash(cfg.merchantId, cfg.secret, f.order_id ?? "", minor, f.currency ?? "")) {
    return new NextResponse("Checkout hash did not verify", { status: 400 });
  }
  const sameSite = (u: string) => u.startsWith(site.url + "/");
  if (![f.return_url, f.cancel_url, f.notify_url].every((u) => u && sameSite(u))) {
    return new NextResponse("Simulator only posts back to this site", { status: 400 });
  }

  const choice = f.simulate;
  if (!choice) return new NextResponse(page(f), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  if (choice === "cancel") return NextResponse.redirect(f.cancel_url, 303);

  const status_code = choice === "success" ? "2" : "-2";
  const notify = {
    merchant_id: cfg.merchantId,
    order_id: f.order_id,
    payment_id: `SIM${Date.now()}`,
    payhere_amount: f.amount,
    payhere_currency: f.currency,
    status_code,
    status_message: choice === "success" ? "Successfully completed (simulated)" : "Payment failed (simulated)",
    method: "VISA",
  };
  const md5sig = notifySignature(cfg.merchantId, cfg.secret, notify);
  const body = new URLSearchParams({ ...notify, md5sig });
  await fetch(f.notify_url, { method: "POST", body });
  // PayHere sometimes retries; send the same notification twice to prove it credits once.
  if (choice === "success") await fetch(f.notify_url, { method: "POST", body });
  return NextResponse.redirect(choice === "success" ? f.return_url : f.cancel_url, 303);
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function page(f: Record<string, string>) {
  const hidden = Object.entries(f)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(v)}">`)
    .join("");
  const button = (v: string, label: string) =>
    `<button name="simulate" value="${v}" style="display:block;width:100%;margin:8px 0;padding:14px;font-size:16px;border-radius:6px;border:1px solid #302822;background:${v === "success" ? "#302822;color:#fff" : "#fff"}">${label}</button>`;
  return `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width"><title>Payment simulator</title><meta name="robots" content="noindex"></head>
<body style="font-family:system-ui;max-width:420px;margin:48px auto;padding:0 16px;color:#302822">
<p style="background:#fff3cd;padding:12px;border-radius:6px">Local PayHere simulator. No real payment.</p>
<h1 style="font-size:22px">${esc(f.items ?? "")}</h1><p style="font-size:28px;margin:8px 0 24px">${esc(f.currency ?? "")} ${esc(f.amount ?? "")}</p>
<form method="post">${hidden}${button("success", "Simulate successful payment")}${button("fail", "Simulate failed payment")}${button("cancel", "Cancel and return")}</form>
</body></html>`;
}
