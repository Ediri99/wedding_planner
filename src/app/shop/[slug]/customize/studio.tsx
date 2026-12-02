"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { browser } from "react-dom";
import { fitNames } from "@/components/plate/geometry";
import { PlatePreview } from "@/components/plate/plate-preview";
import { Button } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/field";
import { bag, saveDesign } from "@/lib/bag";
import type { Product } from "@/lib/catalogue";
import {
  defaultConfiguration,
  dependentChanges,
  formatEventDate,
  incompatibility,
  namesLine,
  priceBreakdown,
} from "@/lib/configure";
import { formatLkr } from "@/lib/money";
import { MAX_NAME, MAX_QUOTE, labelOf, offered, type Configuration, type OptionSet } from "@/lib/options";
import { ChoiceGroup, SelectField, Step, SwatchGroup } from "./controls";

const draftKey = (slug: string) => `mdv-draft-${slug}`;

type Pending = {
  field: keyof Configuration;
  value: string;
  changes: ReturnType<typeof dependentChanges>;
};

/**
 * Customization studio (spec sections 09 and 28). Renders only in the
 * browser because it restores the customer's draft or bag item from
 * storage, so the first render has to happen where storage exists.
 */
export function Studio({ product, options }: { product: Product; options: OptionSet }) {
  use(browser("The studio restores your saved draft from this browser."));
  const params = useSearchParams();
  const editId = params.get("edit");
  const editing = editId ? bag.get(editId) : undefined;
  const initial = useMemo<Configuration>(() => {
    if (editing && editing.slug === product.slug) return editing.config;
    try {
      const draft = sessionStorage.getItem(draftKey(product.slug));
      if (draft) return { ...defaultConfiguration(product), ...JSON.parse(draft) };
    } catch {}
    return defaultConfiguration(product);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <StudioEditor product={product} options={options} initial={initial} editId={editing ? editId : null} />;
}

function StudioEditor({
  product,
  options,
  initial,
  editId,
}: {
  product: Product;
  options: OptionSet;
  initial: Configuration;
  editId: string | null;
}) {
  // Only options the owner currently offers are shown.
  const sizes = offered(options.size);
  const shapes = offered(options.shape);
  const mirrors = offered(options.mirror);
  const flowers = offered(options.flowers);
  const arrangements = offered(options.arrangement);
  const borders = offered(options.border);
  const holders = offered(options.holder);
  const holderColours = offered(options.holderColour);
  const letteringStyles = offered(options.letteringStyle);
  const fonts = offered(options.font);
  const letteringColours = offered(options.letteringColour);
  const letteringFinishes = offered(options.finish);
  const quotations = offered(options.quotation);
  const religiousWordings = offered(options.religious);
  const extras = offered(options.extras);
  const router = useRouter();
  const [config, setConfig] = useState<Configuration>(initial);
  const [open, setOpen] = useState(1);
  const [pending, setPending] = useState<Pending | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState("");
  const summaryRef = useRef<HTMLDivElement>(null);
  const [focusSummary, setFocusSummary] = useState(0);

  const { lines, total } = priceBreakdown(product, config, options);
  const fit = fitNames(config, false);

  // Keep the draft so leaving and coming back loses nothing.
  useEffect(() => {
    if (!editId) sessionStorage.setItem(draftKey(product.slug), JSON.stringify(config));
  }, [config, editId, product.slug]);

  // Move focus to the error summary once it has rendered.
  useEffect(() => {
    if (focusSummary) summaryRef.current?.focus();
  }, [focusSummary]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  function set<K extends keyof Configuration>(field: K, value: Configuration[K]) {
    if (typeof value === "string") {
      const changes = dependentChanges(product, config, field, value);
      if (changes.length) {
        setPending({ field, value, changes });
        return;
      }
    }
    setConfig((c) => ({ ...c, [field]: value }));
    if (errors[field as string]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as string];
        return next;
      });
    }
  }

  function applyPending() {
    if (!pending) return;
    setConfig((c) => {
      const next = { ...c, [pending.field]: pending.value };
      for (const ch of pending.changes) (next as Record<string, unknown>)[ch.field] = ch.to;
      return next;
    });
    setPending(null);
  }

  const available = <T extends { id: string }>(field: keyof Configuration, list: T[]) =>
    list.filter((o) => !incompatibility(product, config, field, o.id));

  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const earliest = new Date(today.getTime() + product.leadTimeWeeks * 7 * 86400000);
  const rushWarning =
    config.requiredDate && config.requiredDate < iso(earliest)
      ? `That is sooner than our usual ${product.leadTimeWeeks} weeks. We will check whether we can make it, and a rush fee may apply.`
      : "";

  function validate() {
    const e: Record<string, string> = {};
    if (!config.name1.trim()) e.name1 = "Enter the first name";
    if (!config.name2.trim()) e.name2 = "Enter the second name";
    if (!config.eventDate) e.eventDate = "Enter your event date";
    else if (config.eventDate < iso(today)) e.eventDate = "Event date must be in the future";
    if (config.quotation === "custom" && !config.customQuotation.trim()) e.customQuotation = "Write your quotation, or choose “No quotation”";
    if (config.religious === "custom" && !config.customReligious.trim()) e.customReligious = "Write your wording, or choose “None”";
    if (config.requiredDate && config.eventDate && config.requiredDate > config.eventDate)
      e.requiredDate = "We need to deliver before your event date";
    return e;
  }

  function onContinue() {
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) {
      const step = ["requiredDate"].some((k) => e[k]) && Object.keys(e).length === 1 ? 4 : 3;
      setOpen(step);
      setFocusSummary((n) => n + 1);
      return;
    }
    if (editId) bag.update(editId, config);
    else {
      bag.add(product.slug, config);
      sessionStorage.removeItem(draftKey(product.slug));
    }
    router.push("/bag");
  }

  function reset() {
    sessionStorage.removeItem(draftKey(product.slug));
    setConfig(defaultConfiguration(product));
    setErrors({});
    setConfirmReset(false);
    setOpen(1);
    setToast("Design reset to the original");
  }

  const names = namesLine(config);
  const textSummary = [
    `${product.name}, ${labelOf(sizes, config.size)}, ${labelOf(shapes, config.shape).toLowerCase()} shape, ${labelOf(mirrors, config.mirror).toLowerCase()}.`,
    `${labelOf(flowers, config.flowers)}${config.flowers !== "none" ? `, ${labelOf(arrangements, config.arrangement).toLowerCase()}` : ""}. Border: ${labelOf(borders, config.border).toLowerCase()}.`,
    `${labelOf(holders, config.holder)} in ${labelOf(holderColours, config.holderColour).toLowerCase()}.`,
    names ? `Lettering: “${names}” in ${labelOf(fonts, config.font).toLowerCase()}, ${labelOf(letteringColours, config.letteringColour).toLowerCase()}.` : "No names entered yet.",
    config.eventDate ? `Date: ${formatEventDate(config.eventDate)}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="grid-page gap-y-8 pb-28 lg:pb-0">
      {/* Preview: 55% on desktop, sticky; above the steps on mobile */}
      <div className="col-span-4 lg:col-span-7">
        <div className="lg:sticky lg:top-[96px]">
          <div className="overflow-hidden rounded-lg bg-beige">
            <PlatePreview
              config={config}
              options={options}
              uid="studio"
              label={`Live preview. ${textSummary}`}
              sample
              ghost
              className="aspect-square w-full"
            />
          </div>
          <p className="mt-3 text-caption text-taupe-deep">
            Preview is an approximation. Your handmade plate will vary slightly, and you approve a proof
            before we make it.
          </p>
          <details className="mt-2 text-caption">
            <summary className="cursor-pointer text-burgundy underline underline-offset-4">Read the design as text</summary>
            <p className="mt-2 text-taupe-deep">{textSummary}</p>
          </details>
        </div>
      </div>

      {/* Controls: 45% */}
      <div className="col-span-4 lg:col-span-5">
        {Object.keys(errors).length > 0 && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="mb-6 rounded-md border border-error bg-white p-4 text-[15px]"
          >
            <p className="text-label text-error">Please check {Object.keys(errors).length === 1 ? "one detail" : `${Object.keys(errors).length} details`}:</p>
            <ul className="mt-2 list-disc pl-5">
              {Object.entries(errors).map(([field, msg]) => (
                <li key={field}>
                  <a href={`#f-${field}`} className="text-burgundy underline underline-offset-4">
                    {msg}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        {pending && (
          <div role="alert" className="mb-6 rounded-md border border-warning bg-white p-4">
            <p className="text-[15px]">
              Choosing <strong>{pendingLabel(pending, options)}</strong> also changes{" "}
              {pending.changes.map((c) => `${c.from} to ${c.label}`).join(" and ")}.
            </p>
            <div className="mt-3 flex gap-3">
              <Button onClick={applyPending}>Change both</Button>
              <Button variant="secondary" onClick={() => setPending(null)}>
                Keep my choice
              </Button>
            </div>
          </div>
        )}

        <Step
          n={1}
          title="Plate"
          open={open === 1}
          onToggle={() => setOpen(open === 1 ? 0 : 1)}
          summary={`${labelOf(sizes, config.size)}, ${labelOf(shapes, config.shape)}, ${labelOf(mirrors, config.mirror)}`}
        >
          <ChoiceGroup legend="Size" name="size" options={sizes} value={config.size} onChange={(v) => set("size", v)} included={product.included} />
          <ChoiceGroup
            legend="Shape"
            name="shape"
            options={shapes}
            value={config.shape}
            onChange={(v) => set("shape", v as Configuration["shape"])}
            included={product.included}
          />
          <SwatchGroup legend="Mirror" name="mirror" options={mirrors} value={config.mirror} onChange={(v) => set("mirror", v)} included={product.included} />
          <Button variant="secondary" onClick={() => setOpen(2)}>
            Next: flowers and holders
          </Button>
        </Step>

        <Step
          n={2}
          title="Flowers and holders"
          open={open === 2}
          onToggle={() => setOpen(open === 2 ? 0 : 2)}
          summary={`${labelOf(flowers, config.flowers)}, ${labelOf(borders, config.border)}, ${labelOf(holders, config.holder)}`}
        >
          <ChoiceGroup legend="Flowers" name="flowers" options={flowers} value={config.flowers} onChange={(v) => set("flowers", v)} included={product.included} />
          {config.flowers !== "none" && (
            <ChoiceGroup
              legend="Arrangement"
              name="arrangement"
              options={available("arrangement", arrangements)}
              value={config.arrangement}
              onChange={(v) => set("arrangement", v)}
              included={product.included}
              columns={1}
            />
          )}
          <ChoiceGroup
            legend="Border"
            name="border"
            options={available("border", borders)}
            value={config.border}
            onChange={(v) => set("border", v)}
            included={product.included}
            columns={1}
          />
          {config.shape === "heart" && (
            <p className="-mt-4 text-caption text-taupe-deep">Lace isn&rsquo;t offered on heart plates, as it can&rsquo;t follow the curve.</p>
          )}
          <ChoiceGroup
            legend="Ring holders"
            name="holder"
            options={available("holder", holders)}
            value={config.holder}
            onChange={(v) => set("holder", v)}
            included={product.included}
          />
          <SwatchGroup legend="Holder colour" name="holderColour" options={holderColours} value={config.holderColour} onChange={(v) => set("holderColour", v)} />
          <Button variant="secondary" onClick={() => setOpen(3)}>
            Next: lettering
          </Button>
        </Step>

        <Step
          n={3}
          title="Names and lettering"
          open={open === 3}
          onToggle={() => setOpen(open === 3 ? 0 : 3)}
          hasError={["name1", "name2", "eventDate", "customQuotation", "customReligious"].some((k) => errors[k])}
          summary={names ? `${names}${config.eventDate ? `, ${formatEventDate(config.eventDate)}` : ""}` : "Add your names and date"}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="f-name1"
              label="First name"
              required
              maxLength={MAX_NAME}
              autoComplete="off"
              value={config.name1}
              placeholder="Alex"
              error={errors.name1}
              helper={`${config.name1.length}/${MAX_NAME} characters`}
              onChange={(e) => set("name1", e.target.value)}
            />
            <TextField
              id="f-name2"
              label="Second name"
              required
              maxLength={MAX_NAME}
              autoComplete="off"
              value={config.name2}
              placeholder="Sam"
              error={errors.name2}
              helper={`${config.name2.length}/${MAX_NAME} characters`}
              onChange={(e) => set("name2", e.target.value)}
            />
          </div>
          {fit.overflow && (config.name1 || config.name2) && (
            <p role="status" className="-mt-2 rounded-md border border-warning bg-white p-3 text-caption text-warning">
              These names are long, so the lettering will be quite small. We will confirm the layout in
              your proof, or try initials instead.
            </p>
          )}
          <ChoiceGroup legend="Show as" name="letteringStyle" options={letteringStyles} value={config.letteringStyle} onChange={(v) => set("letteringStyle", v)} />
          <TextField
            id="f-eventDate"
            label="Event date"
            type="date"
            required
            min={iso(today)}
            value={config.eventDate}
            error={errors.eventDate}
            helper="Your engagement, wedding or Nikah date. You can type it or pick it."
            onChange={(e) => set("eventDate", e.target.value)}
          />
          <SelectField id="f-quotation" label="Quotation" value={config.quotation} options={quotations} onChange={(v) => set("quotation", v)} />
          {config.quotation === "custom" && (
            <TextField
              id="f-customQuotation"
              label="Your quotation"
              maxLength={MAX_QUOTE}
              value={config.customQuotation}
              error={errors.customQuotation}
              helper={`${config.customQuotation.length}/${MAX_QUOTE} characters`}
              onChange={(e) => set("customQuotation", e.target.value)}
            />
          )}
          <SelectField id="f-religious" label="Religious or cultural wording" value={config.religious} options={religiousWordings} onChange={(v) => set("religious", v)} />
          {config.religious === "custom" && (
            <TextField
              id="f-customReligious"
              label="Your wording"
              maxLength={40}
              value={config.customReligious}
              error={errors.customReligious}
              helper="Arabic, Sinhala or Tamil lettering is checked by hand in your proof."
              onChange={(e) => set("customReligious", e.target.value)}
            />
          )}
          <ChoiceGroup legend="Font" name="font" options={fonts} value={config.font} onChange={(v) => set("font", v)} columns={3} />
          <SwatchGroup legend="Lettering colour" name="letteringColour" options={letteringColours} value={config.letteringColour} onChange={(v) => set("letteringColour", v)} />
          <ChoiceGroup legend="Lettering finish" name="finish" options={letteringFinishes} value={config.finish} onChange={(v) => set("finish", v)} included={product.included} />
          <Button variant="secondary" onClick={() => setOpen(4)}>
            Next: extras and delivery date
          </Button>
        </Step>

        <Step
          n={4}
          title="Extras and delivery date"
          open={open === 4}
          onToggle={() => setOpen(open === 4 ? 0 : 4)}
          hasError={Boolean(errors.requiredDate)}
          summary={config.extras.length ? config.extras.map((e) => labelOf(extras, e)).join(", ") : "Optional extras, notes and your required date"}
        >
          <fieldset>
            <legend className="text-label mb-2">Extras</legend>
            <div className="flex flex-col gap-2">
              {extras.map((x) => (
                <label key={x.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-md border border-taupe/50 bg-white px-3 has-[:checked]:border-espresso">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-espresso"
                    checked={config.extras.includes(x.id)}
                    onChange={(e) =>
                      set("extras", e.target.checked ? [...config.extras, x.id] : config.extras.filter((id) => id !== x.id))
                    }
                  />
                  <span className="flex-1">{x.label}</span>
                  <span className="text-caption text-taupe-deep">+ {formatLkr(x.price)}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <TextArea
            id="f-instructions"
            label="Anything else we should know?"
            maxLength={500}
            value={config.instructions}
            helper="Colours to match, spelling notes or cultural details."
            onChange={(e) => set("instructions", e.target.value)}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="f-reference" className="text-label">
              Reference image (optional)
            </label>
            {config.referenceFile ? (
              <div className="flex min-h-12 items-center justify-between gap-3 rounded-md border border-taupe/50 bg-white px-3">
                <span className="truncate">{config.referenceFile}</span>
                <Button variant="text" onClick={() => set("referenceFile", "")}>
                  Remove
                </Button>
              </div>
            ) : (
              <input
                id="f-reference"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                aria-describedby="f-reference-help"
                className="block w-full text-[15px] file:mr-4 file:min-h-11 file:rounded-md file:border file:border-espresso file:bg-transparent file:px-4 file:text-label hover:file:bg-beige"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f && f.size > 10 * 1024 * 1024) {
                    setToast("That image is over 10 MB. Please choose a smaller one.");
                    e.target.value = "";
                    return;
                  }
                  if (f) set("referenceFile", f.name);
                }}
              />
            )}
            <p id="f-reference-help" className="text-caption text-taupe-deep">
              JPG, PNG or WebP up to 10 MB. In this prototype the file stays on your device.
            </p>
          </div>
          <TextField
            id="f-requiredDate"
            label="Date you need the plate by"
            type="date"
            min={iso(today)}
            max={config.eventDate || undefined}
            value={config.requiredDate}
            error={errors.requiredDate}
            helper={
              rushWarning ||
              `Usually ready in about ${product.leadTimeWeeks} weeks. Leave a few days before your event for delivery.`
            }
            onChange={(e) => set("requiredDate", e.target.value)}
          />
        </Step>

        {/* Price */}
        <div className="mt-8 rounded-lg border border-beige bg-white p-5">
          <h2 className="font-sans text-label">Price breakdown</h2>
          <dl className="mt-3 flex flex-col gap-2 text-[15px]">
            {lines.map((l) => (
              <div key={l.label} className="flex justify-between gap-4">
                <dt className="text-taupe-deep">{l.label}</dt>
                <dd>{formatLkr(l.amount)}</dd>
              </div>
            ))}
            <div className="mt-2 flex justify-between gap-4 border-t border-beige pt-3 font-semibold">
              <dt>Estimated total</dt>
              <dd aria-live="polite" aria-atomic="true">
                {formatLkr(total)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-caption text-taupe-deep">
            Illustrative prices. Delivery is calculated at checkout, and we confirm the final price in your
            quotation.
          </p>
        </div>

        <div className="mt-6 hidden flex-wrap gap-3 lg:flex">
          <Button size="lg" className="flex-1" onClick={onContinue}>
            {editId ? "Update bag" : "Continue to bag"}
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Button
            variant="text"
            onClick={() => {
              saveDesign(product.slug, config);
              setToast("Design saved on this device");
            }}
          >
            Save design
          </Button>
          {confirmReset ? (
            <span className="flex flex-wrap items-center gap-3" role="group" aria-label="Confirm reset">
              <span className="text-caption">Clear every choice and your names?</span>
              <Button variant="secondary" onClick={reset}>
                Yes, reset
              </Button>
              <Button variant="text" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
            </span>
          ) : (
            <Button variant="text" onClick={() => setConfirmReset(true)}>
              Reset design
            </Button>
          )}
        </div>
      </div>

      {/* Sticky price and Continue on mobile */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-beige bg-ivory/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <p className="text-caption text-taupe-deep">Estimated total</p>
            <p className="font-serif text-[22px] leading-tight">{formatLkr(total)}</p>
          </div>
          <Button size="lg" onClick={onContinue}>
            {editId ? "Update bag" : "Continue"}
          </Button>
        </div>
      </div>

      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 lg:bottom-8">
        {toast && <p className="rounded-md bg-espresso px-4 py-3 text-[15px] text-white shadow-lift">{toast}</p>}
      </div>
    </div>
  );
}

function pendingLabel(p: Pending, options: OptionSet) {
  const lists: Partial<Record<keyof Configuration, { id: string; label: string }[]>> = {
    shape: options.shape,
    border: options.border,
    flowers: options.flowers,
    arrangement: options.arrangement,
  };
  return labelOf(lists[p.field] ?? [], p.value);
}
