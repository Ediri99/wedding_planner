"use client";

import { useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { startOnlinePayment, uploadReceipt } from "../actions";

export function PayOptions({
  refCode,
  kind,
  amount,
  reference,
  bank,
  gateway,
}: {
  refCode: string;
  kind: "advance" | "balance";
  amount: string;
  reference: string;
  bank: { accountName: string; bankName: string; branch: string; accountNumber: string; placeholder: boolean };
  gateway: "sandbox" | "live" | "simulator" | null;
}) {
  const [method, setMethod] = useState<"online" | "bank">(gateway ? "online" : "bank");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const formRef = useRef<HTMLFormElement>(null);

  function payOnline() {
    setError(undefined);
    start(async () => {
      const res = await startOnlinePayment(refCode, kind);
      if (res.error || !res.form) return setError(res.error ?? "Please try again.");
      // Post the signed form to the hosted checkout page.
      const f = document.createElement("form");
      f.method = "POST";
      f.action = res.form.action;
      for (const [k, v] of Object.entries(res.form.fields)) {
        const input = document.createElement("input");
        input.type = "hidden";
        input.name = k;
        input.value = v;
        f.appendChild(input);
      }
      document.body.appendChild(f);
      f.submit();
    });
  }

  function onUpload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(undefined);
    const data = new FormData(e.currentTarget);
    start(async () => {
      const res = await uploadReceipt(refCode, kind, data);
      if (res.error) setError(res.error);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <fieldset>
        <legend className="mb-3 text-label">How would you like to pay?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            { id: "online" as const, label: "Card or online banking", hint: "Secure hosted checkout", disabled: !gateway },
            { id: "bank" as const, label: "Bank transfer", hint: "Upload your receipt", disabled: false },
          ].map((o) => (
            <label
              key={o.id}
              className="flex cursor-pointer gap-3 rounded-md border border-taupe/60 bg-white p-4 has-[:checked]:border-espresso has-[:checked]:ring-1 has-[:checked]:ring-espresso has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60"
            >
              <input
                type="radio"
                name="method"
                value={o.id}
                checked={method === o.id}
                disabled={o.disabled}
                onChange={() => setMethod(o.id)}
                className="mt-1 accent-espresso"
              />
              <span>
                <span className="block text-label">{o.label}</span>
                <span className="text-caption text-taupe-deep">{o.disabled ? "Not available yet" : o.hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="rounded-md border border-error bg-white p-4 text-[15px] text-error">
          ⚠ {error}
        </p>
      )}

      {method === "online" && gateway && (
        <div className="rounded-lg border border-beige bg-white p-6">
          <p className="text-[15px]">
            You will be taken to PayHere to pay {amount}. We never see or store your card details. Your order updates once
            PayHere confirms the payment to us.
          </p>
          {gateway !== "live" && (
            <p className="mt-2 text-caption text-warning">
              Test mode ({gateway === "simulator" ? "local simulator" : "PayHere sandbox"}): no real money is taken.
            </p>
          )}
          <Button size="lg" className="mt-5" onClick={payOnline} disabled={pending}>
            {pending ? "Opening secure checkout…" : `Pay ${amount}`}
          </Button>
        </div>
      )}

      {method === "bank" && (
        <div className="rounded-lg border border-beige bg-white p-6">
          <h2 className="mb-3" style={{ fontSize: "var(--text-h5)" }}>
            1. Transfer {amount}
          </h2>
          {bank.placeholder && (
            <p className="mb-3 rounded-md border border-warning p-3 text-caption text-warning">
              Placeholder details. Do not transfer money to this account.
            </p>
          )}
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-[15px]">
            <dt className="text-taupe-deep">Account name</dt>
            <dd>{bank.accountName}</dd>
            <dt className="text-taupe-deep">Bank</dt>
            <dd>
              {bank.bankName}, {bank.branch}
            </dd>
            <dt className="text-taupe-deep">Account number</dt>
            <dd className="font-semibold tracking-wide">{bank.accountNumber}</dd>
            <dt className="text-taupe-deep">Reference</dt>
            <dd className="font-semibold tracking-wide">{reference}</dd>
          </dl>
          <p className="mt-3 text-caption text-taupe-deep">Please use the reference exactly so we can match your payment.</p>

          <h2 className="mt-8 mb-3" style={{ fontSize: "var(--text-h5)" }}>
            2. Upload your receipt
          </h2>
          <form ref={formRef} method="post" encType="multipart/form-data" onSubmit={onUpload} className="flex flex-col gap-4">
            <label htmlFor="receipt" className="text-label">
              Receipt or screenshot (JPG, PNG, WebP or PDF, up to 4 MB)
            </label>
            <input
              id="receipt"
              name="receipt"
              type="file"
              required
              accept="image/jpeg,image/png,image/webp,application/pdf"
              className="block w-full text-[15px] file:mr-4 file:min-h-11 file:rounded-md file:border file:border-espresso file:bg-transparent file:px-4 file:text-label hover:file:bg-beige"
            />
            <div>
              <Button type="submit" size="lg" disabled={pending}>
                {pending ? "Uploading…" : "Submit receipt"}
              </Button>
            </div>
            <p className="text-caption text-taupe-deep">
              Your receipt is stored privately. Uploading is not a confirmed payment: we check it against our bank
              statement and email you once it is verified.
            </p>
          </form>
        </div>
      )}
    </div>
  );
}
