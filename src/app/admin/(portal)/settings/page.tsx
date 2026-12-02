import type { Metadata } from "next";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireStaffPage } from "@/lib/admin/auth";
import { districts, type BusinessSettings } from "@/lib/business";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../../action-form";
import { saveSettings } from "../../catalogue-actions";
import { Card, PageHeader, Skeleton, check, input, label, when } from "../../ui";

export const metadata: Metadata = { title: "Settings" };

/** Business settings the owner must confirm before launch (spec section 46). */
export default function SettingsPage() {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  await requireStaffPage("settings");
  const { data } = await db().from("settings").select("value, version, updated_by, updated_at").eq("key", "business").single();
  const row = data as unknown as { value: BusinessSettings; version: number; updated_by: string | null; updated_at: string };
  const s = row.value;
  const rupees = (minor: number | undefined) => (minor === undefined ? "" : String(minor / 100));

  return (
    <>
      <PageHeader
        title="Settings"
        intro={`Last changed ${when(row.updated_at)}${row.updated_by ? ` by ${row.updated_by.replace("staff:", "")}` : ""}. Customers see these on checkout, payment and order pages.`}
      />
      <ActionForm
        key={row.version}
        action={saveSettings.bind(null, row.version)}
        submit="Save settings"
        resetOnSuccess={false}
        className="flex flex-col gap-6"
      >
        <Card
          title={
            <span className="flex items-center gap-2">
              Bank transfer details {!s.bank.confirmed && <Badge tone="error">placeholder</Badge>}
            </span>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Account name
              <input name="accountName" required defaultValue={s.bank.accountName} className={input} />
            </label>
            <label className={label}>
              Account number
              <input name="accountNumber" required defaultValue={s.bank.accountNumber} className={input} />
            </label>
            <label className={label}>
              Bank
              <input name="bankName" defaultValue={s.bank.bankName} className={input} />
            </label>
            <label className={label}>
              Branch
              <input name="branch" defaultValue={s.bank.branch} className={input} />
            </label>
            <label className={`${check} sm:col-span-2`}>
              <input type="checkbox" name="bankConfirmed" defaultChecked={s.bank.confirmed} /> These are the real account details (removes the
              “details to be confirmed” warning customers see)
            </label>
          </div>
        </Card>

        <Card title="Delivery and pickup">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Standard delivery fee per order (LKR)
              <input name="deliveryFee" type="number" min={0} step={1} required defaultValue={rupees(s.deliveryFee)} className={input} />
            </label>
            <span />
            <label className={label}>
              Pickup address
              <input name="pickupAddress" required defaultValue={s.pickup.address} className={input} />
            </label>
            <label className={label}>
              Pickup hours
              <input name="pickupHours" defaultValue={s.pickup.hours} className={input} />
            </label>
            <label className={`${check} sm:col-span-2`}>
              <input type="checkbox" name="pickupConfirmed" defaultChecked={s.pickup.confirmed} /> Pickup address and hours are confirmed
            </label>
          </div>
          <details className="mt-4">
            <summary className="cursor-pointer text-label">Delivery fee by district (leave empty to use the standard fee)</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {districts.map((d) => (
                <label key={d} className={label}>
                  {d}
                  <input name={`fee_${d}`} type="number" min={0} step={1} defaultValue={rupees(s.districtFees?.[d])} className={input} />
                </label>
              ))}
            </div>
          </details>
        </Card>

        <Card title="Quotes and proofs">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={label}>
              Quote valid for (days)
              <input name="quoteValidDays" type="number" min={1} max={30} required defaultValue={s.quoteValidDays} className={input} />
            </label>
            <label className={label}>
              Proof revisions included
              <input name="revisionAllowance" type="number" min={0} max={10} required defaultValue={s.revisionAllowance} className={input} />
            </label>
            <label className={label}>
              Terms version
              <input name="termsVersion" maxLength={40} defaultValue={s.termsVersion} className={input} />
              <span className="text-taupe-deep">Change this whenever the terms text changes.</span>
            </label>
          </div>
        </Card>

        <Card title="Contact and launch">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={label}>
              Customer support email
              <input name="supportEmail" type="text" defaultValue={s.supportEmail} className={input} />
            </label>
            <label className={label}>
              Support phone or WhatsApp
              <input name="supportPhone" defaultValue={s.supportPhone} className={input} />
            </label>
            <label className={`${check} sm:col-span-2`}>
              <input type="checkbox" name="showDrafts" defaultChecked={s.showDrafts} /> Pre-launch preview: show draft designs in the shop.
              Turn this off at launch so only published designs can be ordered.
            </label>
          </div>
        </Card>
      </ActionForm>
    </>
  );
}
