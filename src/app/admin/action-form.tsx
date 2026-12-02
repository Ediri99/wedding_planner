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
  className,
}: {
  action: (form: FormData) => Promise<AdminResult>;
  submit: string;
  children?: ReactNode;
  variant?: "primary" | "secondary";
  confirm?: string;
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
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget);
        setError(undefined);
        setDone(false);
        start(async () => {
          const res = await action(data);
          if (res.error) setError(res.error);
          else {
            setDone(true);
            ref.current?.reset();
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
            Done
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
