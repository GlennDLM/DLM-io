/* eslint-disable @next/next/no-img-element */
import { cn } from "@/lib/cn";

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter((p) => !/^(de|van|der|al|den|het)$/i.test(p));
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

const SIZES = { sm: "size-6 text-[10px]", md: "size-8 text-[11.5px]", lg: "size-11 text-sm", xl: "size-20 text-xl" } as const;

/** Profielfoto of initialen. `src` = /api/avatar/… (alleen voor ingelogde gebruikers). */
export function Avatar({ name, src, size = "md", className }: { name: string; src?: string | null; size?: keyof typeof SIZES; className?: string }) {
  const s = SIZES[size];
  if (src) return <img src={src} alt="" aria-hidden className={cn("shrink-0 rounded-full object-cover", s, className)} />;
  return (
    <span aria-hidden className={cn("inline-flex shrink-0 items-center justify-center rounded-full bg-accent-soft font-semibold text-accent", s, className)}>
      {initials(name)}
    </span>
  );
}

export function AvatarGroup({ names, people, max = 4 }: { names?: string[]; people?: { name: string; src?: string | null }[]; max?: number }) {
  const list = people ?? (names ?? []).map((n) => ({ name: n, src: null }));
  const shown = list.slice(0, max);
  return (
    <span className="flex -space-x-1" aria-label={list.map((p) => p.name).join(", ")}>
      {shown.map((p) => <Avatar key={p.name} name={p.name} src={p.src} size="sm" className="size-7 ring-2 ring-surface" />)}
      {list.length > max && <span className="inline-flex size-7 items-center justify-center rounded-full bg-surface-2 text-[10px] font-medium text-muted ring-2 ring-surface">+{list.length - max}</span>}
    </span>
  );
}
