"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextArea, TextField } from "@/components/ui/field";

type Values = Record<"name" | "email" | "phone" | "eventDate" | "requiredDate" | "description", string>;

const empty: Values = { name: "", email: "", phone: "", eventDate: "", requiredDate: "", description: "" };

/**
 * Bespoke request (spec section 29). In the prototype nothing is sent: the
 * review step shows what the owner would receive.
 */
export function BespokeForm() {
  const [values, setValues] = useState<Values>(empty);
  const [consent, setConsent] = useState(false);
  const [files, setFiles] = useState<string[]>([]);
  const [errors, setErrors] = useState<Partial<Record<keyof Values | "consent", string>>>({});
  const [stage, setStage] = useState<"edit" | "review" | "sent">("edit");

  const field = (k: keyof Values) => ({
    id: `b-${k}`,
    value: values[k],
    error: errors[k],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [k]: e.target.value })),
  });

  function review(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    if (!values.name.trim()) next.name = "Enter your name";
    if (!/^\S+@\S+\.\S+$/.test(values.email)) next.email = "Enter an email address like name@example.com";
    if (!values.eventDate) next.eventDate = "Enter your event date";
    if (values.requiredDate && values.eventDate && values.requiredDate > values.eventDate)
      next.requiredDate = "We need to deliver before your event date";
    if (values.description.trim().length < 20) next.description = "Tell us a little more (at least 20 characters)";
    if (files.length && !consent) next.consent = "Please confirm you may share these images";
    setErrors(next);
    if (Object.keys(next).length === 0) setStage("review");
  }

  if (stage === "sent") {
    return (
      <div role="status" className="rounded-lg border border-beige bg-white p-8">
        <h2 style={{ fontSize: "var(--text-h4)" }}>Request received (prototype)</h2>
        <p className="mt-3 text-taupe-deep">
          In the live store, the owner would now review your idea by hand and reply with a quotation,
          a proposed delivery date and the payment schedule. Nothing is booked until you accept it.
          This prototype has not sent anything.
        </p>
      </div>
    );
  }

  if (stage === "review") {
    return (
      <div className="rounded-lg border border-beige bg-white p-6 lg:p-8">
        <h2 style={{ fontSize: "var(--text-h4)" }}>Review your request</h2>
        <dl className="mt-4 grid gap-3 text-[15px] sm:grid-cols-2">
          {(
            [
              ["Name", values.name],
              ["Email", values.email],
              ["Phone", values.phone || "Not given"],
              ["Event date", values.eventDate],
              ["Needed by", values.requiredDate || "Not given"],
              ["Inspiration", files.length ? files.join(", ") : "None"],
            ] as const
          ).map(([k, v]) => (
            <div key={k}>
              <dt className="text-caption text-taupe-deep">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
          <div className="sm:col-span-2">
            <dt className="text-caption text-taupe-deep">Your design</dt>
            <dd className="whitespace-pre-line">{values.description}</dd>
          </div>
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button size="lg" onClick={() => setStage("sent")}>
            Request quotation
          </Button>
          <Button size="lg" variant="secondary" onClick={() => setStage("edit")}>
            Edit details
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={review} noValidate className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Your name" required autoComplete="name" {...field("name")} />
        <TextField label="Email" type="email" required autoComplete="email" {...field("email")} />
        <TextField label="Phone" type="tel" autoComplete="tel" helper="Optional, for quick questions" {...field("phone")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Event date" type="date" required {...field("eventDate")} />
        <TextField label="Needed by" type="date" helper="If earlier than the event" {...field("requiredDate")} />
      </div>
      <TextArea
        label="Describe your design"
        required
        maxLength={1500}
        helper="Colours, flowers, shape, wording, and any cultural or religious details."
        {...field("description")}
      />
      <div className="flex flex-col gap-2">
        <label htmlFor="b-files" className="text-label">
          Inspiration images (optional)
        </label>
        <input
          id="b-files"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          aria-describedby="b-files-help"
          onChange={(e) => setFiles(Array.from(e.target.files ?? []).slice(0, 5).map((f) => f.name))}
          className="block w-full text-[15px] file:mr-4 file:min-h-11 file:rounded-md file:border file:border-espresso file:bg-transparent file:px-4 file:text-label hover:file:bg-beige"
        />
        <p id="b-files-help" className="text-caption text-taupe-deep">
          Up to 5 images, 10 MB each. In this prototype they stay on your device.
        </p>
        {files.length > 0 && (
          <label className="mt-1 flex items-start gap-3">
            <input type="checkbox" className="mt-1 h-5 w-5 accent-espresso" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>
              These are my own photos, or I have permission to share them. I understand they are for
              reference and Maison de Vows will create an original design.
              {errors.consent && <span className="block text-caption text-error">{errors.consent}</span>}
            </span>
          </label>
        )}
      </div>
      <div>
        <Button type="submit" size="lg">
          Review request
        </Button>
      </div>
    </form>
  );
}
