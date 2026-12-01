import { cn } from "@/lib/cn";

/** Voortgangsbalk. Toon altijd ook het percentage of de waarde als tekst. */
export function Progress({ value, label, tone = "accent", showValue = true }: { value: number; label: string; tone?: "accent" | "success" | "warning" | "danger"; showValue?: boolean }) {
  const v = Math.max(0, Math.min(100, value));
  const fill = { accent: "bg-accent", success: "bg-success", warning: "bg-warning", danger: "bg-danger" }[tone];
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-[13px]">
        <span className="text-text">{label}</span>
        {showValue && <span className="tabular text-muted">{Math.round(value)}%</span>}
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn("h-full rounded-full", fill)} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}
