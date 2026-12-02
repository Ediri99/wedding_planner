import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { currentSession } from "@/lib/admin/auth";
import { signOut } from "../actions";
import { MfaForm } from "./mfa-form";

export const metadata: Metadata = { title: "Two-step sign in", robots: { index: false } };

/** Second sign-in step: every staff account must use an authenticator app (spec section 21). */
export default function MfaPage() {
  return (
    <div className="container-page max-w-md py-16">
      <h1 className="mb-2" style={{ fontSize: "var(--text-h3)" }}>
        Two-step sign in
      </h1>
      <Suspense fallback={<p className="text-taupe-deep">Checking your sign-in…</p>}>
        <MfaStep />
      </Suspense>
    </div>
  );
}

async function MfaStep() {
  const session = await currentSession();
  if (!session?.staff) redirect("/admin/login");
  if (session.aal === "aal2") redirect("/admin");
  return (
    <>
      <MfaForm enrolled={session.enrolled} />
      <form action={signOut} className="mt-8 text-caption text-taupe-deep">
        Signed in as {session.email}.{" "}
        <button className="text-burgundy underline underline-offset-4">Use a different account</button>
      </form>
    </>
  );
}
