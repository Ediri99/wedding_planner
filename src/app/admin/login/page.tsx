import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentSession } from "@/lib/admin/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <div className="container-page max-w-md py-16">
      <h1 className="mb-6" style={{ fontSize: "var(--text-h3)" }}>
        Staff sign in
      </h1>
      <Suspense fallback={<p className="text-taupe-deep">Loading…</p>}>
        <AlreadySignedIn />
        <LoginForm />
      </Suspense>
      <p className="mt-8 text-caption text-taupe-deep">
        After your password you will be asked for a code from your authenticator app. Lost your phone? Ask the owner
        to reset your two-step sign in.
      </p>
    </div>
  );
}

/** Skips this page for staff who are already part or fully signed in. */
async function AlreadySignedIn() {
  const s = await currentSession();
  if (s?.staff) redirect(s.aal === "aal2" ? "/admin" : "/admin/mfa");
  return null;
}
