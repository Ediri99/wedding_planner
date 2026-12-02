import type { Metadata } from "next";
import { Suspense } from "react";
import { requireStaffPage } from "@/lib/admin/auth";
import { optionGroups, type OptionGroup } from "@/lib/options";
import { db } from "@/lib/supabase/admin";
import { ActionForm } from "../../action-form";
import { addOption, saveOption } from "../../catalogue-actions";
import { Card, PageHeader, Skeleton, check, input, label } from "../../ui";

export const metadata: Metadata = { title: "Materials and options" };

/**
 * Materials and customization options (spec sections 09 and 40): the
 * mirrors, flowers, borders, holders, colours, wording and extras customers
 * choose in the studio, with their prices. Supplier costs, stock and bills
 * of materials are phase 2.
 */
export default function OptionsPage(props: PageProps<"/admin/options">) {
  return (
    <Suspense fallback={<Skeleton rows={8} />}>
      <Options searchParams={props.searchParams} />
    </Suspense>
  );
}

type Row = {
  group_key: OptionGroup;
  id: string;
  label: string;
  price_minor: number;
  hint: string | null;
  color: string | null;
  active: boolean;
  sort_order: number;
  version: number;
};

async function Options({ searchParams }: { searchParams: PageProps<"/admin/options">["searchParams"] }) {
  await requireStaffPage("catalogue");
  const sp = await searchParams;
  const { data } = await db().from("option_values").select("*").order("sort_order");
  const rows = (data ?? []) as Row[];
  const current = optionGroups.find((g) => g.key === sp.group) ?? optionGroups[0];
  const list = rows.filter((r) => r.group_key === current.key);

  return (
    <>
      <PageHeader
        title="Materials and options"
        intro="Prices are extra charges on top of a design's base price (a design can include an option for free). Hidden options disappear from the studio; past orders keep what was chosen."
      />
      <nav aria-label="Option groups" className="mb-6 flex flex-wrap gap-2 text-label">
        {optionGroups.map((g) => (
          <a
            key={g.key}
            href={`/admin/options?group=${g.key}`}
            aria-current={g.key === current.key ? "page" : undefined}
            className={g.key === current.key ? "rounded-md bg-espresso px-3 py-1.5 text-white" : "rounded-md border border-taupe/50 bg-white px-3 py-1.5"}
          >
            {g.label}
          </a>
        ))}
      </nav>

      <Card title={current.label}>
        {!current.addable && (
          <p className="mb-4 text-caption text-taupe-deep">
            The live preview draws these from code, so you can rename, reprice or hide them here. Adding a new one needs a small
            change to the preview first.
          </p>
        )}
        <div className="flex flex-col divide-y divide-beige">
          {list.map((o) => (
            <ActionForm
              key={`${o.id}-${o.version}`}
              action={saveOption.bind(null, o.group_key, o.id, o.version)}
              submit="Save"
              variant="secondary"
              resetOnSuccess={false}
              className="grid items-end gap-3 py-4 sm:grid-cols-[1.4fr_0.8fr_1.4fr_auto] xl:grid-cols-[1.4fr_0.7fr_1.4fr_0.6fr_0.5fr_auto]"
            >
              <label className={label}>
                Label
                <input name="label" required maxLength={80} defaultValue={o.label} className={input} />
              </label>
              {current.priced ? (
                <label className={label}>
                  Extra charge (LKR)
                  <input name="price" type="number" min={0} step={1} required defaultValue={o.price_minor / 100} className={input} />
                </label>
              ) : (
                <span />
              )}
              <label className={label}>
                Hint (optional)
                <input name="hint" maxLength={120} defaultValue={o.hint ?? ""} className={input} />
              </label>
              {current.swatch ? (
                <label className={label}>
                  Colour
                  <input name="color" type="color" defaultValue={o.color ?? "#ffffff"} className="h-11 w-full rounded-md border border-taupe bg-white" />
                </label>
              ) : (
                <span className="hidden xl:block" />
              )}
              <label className={label}>
                Order
                <input name="sortOrder" type="number" min={0} max={999} defaultValue={o.sort_order} className={input} />
              </label>
              <label className={`${check} h-11`}>
                <input type="checkbox" name="active" defaultChecked={o.active} disabled={current.fallback.includes(o.id)} />
                {current.fallback.includes(o.id) && <input type="hidden" name="active" value="on" />}
                Offered
              </label>
            </ActionForm>
          ))}
        </div>
        {current.addable && (
          <div className="mt-4 border-t border-beige pt-4">
            <h3 className="mb-2 text-label">Add to {current.label.toLowerCase()}</h3>
            <ActionForm action={addOption.bind(null, current.key)} submit="Add option" className="grid items-end gap-3 sm:grid-cols-4">
              <label className={label}>
                Label
                <input name="label" required maxLength={80} className={input} />
              </label>
              {current.priced && (
                <label className={label}>
                  Extra charge (LKR)
                  <input name="price" type="number" min={0} step={1} defaultValue={0} required className={input} />
                </label>
              )}
              <label className={label}>
                Hint (optional)
                <input name="hint" maxLength={120} className={input} />
              </label>
              {current.swatch && (
                <label className={label}>
                  Colour
                  <input name="color" type="color" defaultValue="#d9c7b0" className="h-11 w-full rounded-md border border-taupe bg-white" />
                </label>
              )}
            </ActionForm>
          </div>
        )}
      </Card>
      <p className="mt-6 text-caption text-taupe-deep">
        Supplier costs, stock levels and bills of materials per design are planned for phase 2 (spec section 45).
      </p>
    </>
  );
}
