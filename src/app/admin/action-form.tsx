"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { AdminResult } from "./actions";

/** A small form wrapper for staff actions: shows the server's error inline. */
export function ActionForm({
  action,
  submit,
  children,
  variant = "primary",
  confirm,
  confirmIf,
  resetOnSuccess = true,
  className,
}: {
  action: (form: FormData) => Promise<AdminResult>;
  submit: string;
  children?: ReactNode;
  variant?: "primary" | "secondary";
  confirm?: string;
  /** Asks only when the form's values call for it, e.g. archiving. */
  confirmIf?: (form: FormData) => string | null;
  /** Clear the fields after success (off for edit forms, which re-render with saved values). */
  resetOnSuccess?: boolean;
  className?: string;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      method="post"
      className={className ?? "flex flex-col gap-3"}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const question = confirm ?? confirmIf?.(data);
        if (question && !window.confirm(question)) return;
        setError(undefined);
        setDone(false);
        start(async () => {
          const res = await action(data);
          if (res.error) setError(res.error);
          else {
            setDone(true);
            if (resetOnSuccess) ref.current?.reset();
          }
        });
      }}
    >
      {children}
      <div className="flex items-center gap-3">
        <Button type="submit" variant={variant} disabled={pending}>
          {pending ? "Working…" : submit}
        </Button>
        {done && !error && (
          <span role="status" className="text-caption text-success">
            {resetOnSuccess ? "Done" : "Saved"}
          </span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-caption text-error">
          ⚠ {error}
        </p>
      )}
    </form>
  );
}

/** Opens a private file through a fresh signed link. */
export function FileLink({ open, label }: { open: () => Promise<string | null>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      className="text-label text-burgundy underline underline-offset-4"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const url = await open();
          if (url) window.open(url, "_blank", "noopener");
        })
      }
    >
      {pending ? "Opening…" : label}
    </button>
  );
}
