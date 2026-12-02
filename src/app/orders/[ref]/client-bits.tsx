"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { acceptQuote } from "./actions";

export function AcceptQuoteButton({ refCode, version }: { refCode: string; version: number }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <label className="flex gap-3 text-[15px]">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 h-5 w-5 accent-espresso" />
        <span>I accept this quotation (version {version}), including the price, advance and proposed date.</span>
      </label>
      <div>
        <Button
          size="lg"
          disabled={!agreed || pending}
          disabledReason={!agreed ? "Tick the box to accept." : undefined}
          onClick={() =>
            start(async () => {
              const res = await acceptQuote(refCode, version);
              setError(res.error);
            })
          }
        >
          {pending ? "Accepting…" : "Accept quotation"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {error}
        </p>
      )}
    </div>
  );
}

/** After returning from the gateway, re-check for the signed confirmation for a short while. */
export function PaymentPending() {
  const router = useRouter();
  useEffect(() => {
    let n = 0;
    const t = setInterval(() => {
      n += 1;
      router.refresh();
      if (n >= 10) clearInterval(t);
    }, 3000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
