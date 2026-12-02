"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { signIn, type AdminResult } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<AdminResult, FormData>(signIn, {});
  return (
    <form action={action} className="flex flex-col gap-5">
      <TextField name="email" type="email" label="Email" autoComplete="username" required />
      <TextField name="password" type="password" label="Password" autoComplete="current-password" required />
      {state.error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {state.error}
        </p>
      )}
      <div>
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </Button>
      </div>
    </form>
  );
}
