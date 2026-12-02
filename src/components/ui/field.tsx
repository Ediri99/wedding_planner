import { useId, type ComponentProps } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-md border bg-white px-4 text-espresso placeholder:text-taupe-deep " +
  "transition-colors focus-visible:outline-2 focus-visible:outline-burgundy " +
  "disabled:cursor-not-allowed disabled:bg-beige disabled:text-taupe-deep";

type FieldProps = {
  label: string;
  helper?: string;
  error?: string;
  className?: string;
};

/** Text input with a visible label, helper and inline error (48px tall). */
export function TextField({
  label,
  helper,
  error,
  className,
  ...props
}: FieldProps & Omit<ComponentProps<"input">, "className">) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-label">
        {label}
        {props.required && <span className="text-error"> *</span>}
      </label>
      <input
        id={id}
        className={cn(control, "h-12", error ? "border-error" : "border-taupe")}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helperId, errorId].filter(Boolean).join(" ") || undefined}
        {...props}
      />
      {helper && !error && (
        <p id={helperId} className="text-caption text-taupe-deep">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption text-error">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  );
}

export function TextArea({
  label,
  helper,
  error,
  className,
  ...props
}: FieldProps & Omit<ComponentProps<"textarea">, "className">) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-label">
        {label}
        {props.required && <span className="text-error"> *</span>}
      </label>
      <textarea
        id={id}
        rows={4}
        className={cn(control, "py-3", error ? "border-error" : "border-taupe")}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helperId, errorId].filter(Boolean).join(" ") || undefined}
        {...props}
      />
      {helper && !error && (
        <p id={helperId} className="text-caption text-taupe-deep">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption text-error">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  );
}

export function SelectField({
  label,
  helper,
  error,
  className,
  children,
  ...props
}: FieldProps & Omit<ComponentProps<"select">, "className">) {
  const generatedId = useId();
  const id = props.id ?? generatedId;
  const helperId = helper ? `${id}-helper` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-label">
        {label}
        {props.required && <span className="text-error"> *</span>}
      </label>
      <select
        id={id}
        className={cn(control, "h-12", error ? "border-error" : "border-taupe")}
        aria-invalid={error ? true : undefined}
        aria-describedby={[helperId, errorId].filter(Boolean).join(" ") || undefined}
        {...props}
      >
        {children}
      </select>
      {helper && !error && (
        <p id={helperId} className="text-caption text-taupe-deep">
          {helper}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-caption text-error">
          <span aria-hidden="true">⚠ </span>
          {error}
        </p>
      )}
    </div>
  );
}
