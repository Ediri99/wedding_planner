"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { requestLink, type TrackState } from "./actions";

export function TrackForm() {
  const [state, action, pending] = useActionState<TrackState, FormData>(requestLink, {});
  if (state.sent) {
    return (
      <div role="status" className="rounded-lg border border-success bg-white p-6">
        <p className="text-label text-success">Check your inbox</p>
        <p className="mt-2 text-[15px]">
          If the reference and email match an order, a link is on its way. It works for seven days.
        </p>
      </div>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-5">
      <TextField name="ref" label="Order reference" placeholder="MDV-7K3P9Q" required autoCapitalize="characters" />
      <TextField name="email" type="email" label="Email" autoComplete="email" required />
      {state.error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {state.error}
        </p>
      )}
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Sending…" : "Email me a link"}
        </Button>
      </div>
    </form>
  );
}
