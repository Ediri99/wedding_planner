"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { startEnrolment, verifyCode, type AdminResult, type Enrolment } from "../actions";

/**
 * Authenticator app step. First time: scan a QR code (or type the key) into
 * an app such as Google Authenticator, Microsoft Authenticator or 1Password,
 * then confirm with a code. After that: just the 6-digit code.
 */
export function MfaForm({ enrolled }: { enrolled: boolean }) {
  const [setup, setSetup] = useState<Enrolment | null>(null);
  const [starting, start] = useTransition();

  if (!enrolled && !setup?.factorId) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-[15px] text-taupe-deep">
          Staff accounts need an authenticator app as a second step, so a stolen password is not enough to get in.
          Install one on your phone (Google Authenticator, Microsoft Authenticator or 1Password all work), then set it
          up here. It takes a minute.
        </p>
        {setup?.error && (
          <p role="alert" className="text-caption text-error">
            ⚠ {setup.error}
          </p>
        )}
        <div>
          <Button type="button" size="lg" disabled={starting} onClick={() => start(async () => setSetup(await startEnrolment()))}>
            {starting ? "Preparing…" : "Set up authenticator app"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {setup?.qr && (
        <div className="flex flex-col gap-3">
          <p className="text-[15px]">
            1. In your authenticator app, add an account and scan this code.
          </p>
          {/* Supabase returns the QR code as an SVG data URL. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR code for your authenticator app" width={200} height={200} className="rounded-md border border-beige bg-white p-2" />
          <details className="text-caption">
            <summary className="cursor-pointer text-burgundy underline underline-offset-4">Can&rsquo;t scan? Type this key instead</summary>
            <code className="mt-2 block break-all rounded bg-beige px-2 py-1 text-[14px]">{setup.secret}</code>
          </details>
          <p className="text-[15px]">2. Enter the 6-digit code the app shows.</p>
        </div>
      )}
      {!setup?.qr && <p className="text-[15px] text-taupe-deep">Enter the 6-digit code from your authenticator app.</p>}
      <CodeForm factorId={setup?.factorId ?? null} />
    </div>
  );
}

function CodeForm({ factorId }: { factorId: string | null }) {
  const [state, action, pending] = useActionState<AdminResult, FormData>(verifyCode.bind(null, factorId), {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <TextField
        name="code"
        label="Code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
      />
      {state.error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {state.error}
        </p>
      )}
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Checking…" : "Verify and continue"}
        </Button>
      </div>
    </form>
  );
}
