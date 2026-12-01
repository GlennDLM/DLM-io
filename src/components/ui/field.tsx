import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

const control =
  "w-full rounded-md border bg-surface px-3 text-sm text-text placeholder:text-subtle transition-colors " +
  "focus:outline-none focus:ring-2 focus:ring-ring focus:border-accent disabled:opacity-60 disabled:bg-surface-2";

type FieldShellProps = { label: string; error?: string; hint?: ReactNode; required?: boolean; id: string; children: ReactNode; className?: string };

/** Label + controle + hint/foutmelding. Koppelt aria-attributen automatisch. */
export function FieldShell({ label, error, hint, required, id, children, className }: FieldShellProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-[13px] font-medium text-text">
        {label}
        {required && <span className="text-danger ml-0.5" aria-hidden>*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger" role="alert">{error}</p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

type Common = { label: string; error?: string; hint?: ReactNode; containerClassName?: string };

export const TextField = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common>(function TextField(
  { label, error, hint, containerClassName, className, id, required, ...rest }, ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fid} className={containerClassName}>
      <input ref={ref} id={fid} required={required} aria-invalid={!!error || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, "h-9", error ? "border-danger" : "border-border", className)} {...rest} />
    </FieldShell>
  );
});

export const TextAreaField = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(function TextAreaField(
  { label, error, hint, containerClassName, className, id, required, rows = 3, ...rest }, ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fid} className={containerClassName}>
      <textarea ref={ref} id={fid} rows={rows} required={required} aria-invalid={!!error || undefined}
        aria-describedby={error ? `${fid}-error` : hint ? `${fid}-hint` : undefined}
        className={cn(control, "py-2", error ? "border-danger" : "border-border", className)} {...rest} />
    </FieldShell>
  );
});

export const SelectField = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common & { options: { value: string; label: string }[] }>(function SelectField(
  { label, error, hint, containerClassName, className, id, required, options, ...rest }, ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fid} className={containerClassName}>
      <select ref={ref} id={fid} required={required} aria-invalid={!!error || undefined}
        className={cn(control, "h-9 pr-8", error ? "border-danger" : "border-border", className)} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </FieldShell>
  );
});
