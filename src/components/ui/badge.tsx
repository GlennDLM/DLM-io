import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Status-tonen + dienstkleuren (vast, gezamenlijk): social & advertising (roze), web, AI & performance (blauw), content & branding (oranje). */
export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "social" | "web" | "content";
const tones: Record<Tone, string> = {
  neutral: "bg-surface-2 text-muted border-border",
  accent: "bg-accent-soft text-accent border-transparent",
  success: "bg-success-soft text-success border-transparent",
  warning: "bg-warning-soft text-warning border-transparent",
  danger: "bg-danger-soft text-danger border-transparent",
  social: "bg-domain-social-soft text-domain-social border-transparent",
  web: "bg-domain-web-soft text-domain-web border-transparent",
  content: "bg-domain-content-soft text-domain-content border-transparent",
};

/** Statuslabel. Altijd tekst + kleur, nooit alleen kleur. */
export function Badge({ tone = "neutral", children, className, dot }: { tone?: Tone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11.5px] font-medium whitespace-nowrap", tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}
