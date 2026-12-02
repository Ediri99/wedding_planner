import { NextResponse, type NextRequest } from "next/server";
import { redeemLinkToken } from "@/lib/orders/access";

/** Emailed order links land here: swap the link token for a browser session. */
export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  const ref = token.length >= 32 && token.length <= 64 ? await redeemLinkToken(token) : null;
  const to = new URL(ref ? `/orders/${ref}` : "/track?expired=1", request.url);
  const res = NextResponse.redirect(to, 303);
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("Cache-Control", "no-store");
  return res;
}
