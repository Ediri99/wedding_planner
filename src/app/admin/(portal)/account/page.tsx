import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaffPage, roles } from "@/lib/admin/auth";
import { ActionForm } from "../../action-form";
import { changePassword } from "../../actions";
import { Card, PageHeader, Skeleton, input, label } from "../../ui";

export const metadata: Metadata = { title: "Your account" };

export default function AccountPage() {
  return (
    <Suspense fallback={<Skeleton rows={3} />}>
      <Account />
    </Suspense>
  );
}

async function Account() {
  const me = await requireStaffPage();
  return (
    <>
      <PageHeader title="Your account" intro={`${me.name} · ${me.email} · ${roles.find((r) => r.id === me.role)?.label}`} />
      <Card title="Change password" className="max-w-lg">
        <ActionForm action={changePassword} submit="Change password" className="flex flex-col gap-3">
          <label className={label}>
            New password (12+ characters)
            <input name="password" type="password" required minLength={12} autoComplete="new-password" className={input} />
          </label>
          <label className={label}>
            New password again
            <input name="confirm" type="password" required minLength={12} autoComplete="new-password" className={input} />
          </label>
        </ActionForm>
      </Card>
      <p className="mt-6 max-w-lg text-caption text-taupe-deep">
        New phone? Ask the owner to reset your authenticator, then set it up again at your next sign-in.
      </p>
    </>
  );
}
