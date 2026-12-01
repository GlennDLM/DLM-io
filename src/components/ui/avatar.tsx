import { cn } from "@/lib/cn";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter((p) => !/^(de|van|der|al|den|het)$/i.test(p));
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

export function Avatar({ name, size = "md", className }: { name: string; size?: "sm" | "md" | "lg"; className?: string }) {
  const s = { sm: "size-6 text-[10px]", md: "size-8 text-[11.5px]", lg: "size-11 text-sm" }[size];
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent", s, className)}>
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({ names, max = 4 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max);
  return (
    <span className="flex -space-x-1" aria-label={names.join(", ")}>
      {shown.map((n) => <Avatar key={n} name={n} size="sm" className="size-7 ring-2 ring-surface" />)}
      {names.length > max && <span className="inline-flex size-7 items-center justify-center rounded-full bg-surface-2 text-[10px] font-medium text-muted ring-2 ring-surface">+{names.length - max}</span>}
    </span>
  );
}
