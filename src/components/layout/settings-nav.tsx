import Link from "next/link";
import { NAV_FOOTER } from "@/lib/navigation";
import { can, type CurrentUser } from "@/server/auth/current-user";
import type { Permission } from "@/lib/permissions";
import { cn } from "@/lib/cn";

/** Tabbladen binnen Instellingen; toont alleen onderdelen waarvoor de gebruiker rechten heeft. */
export function SettingsNav({ user, active }: { user: CurrentUser; active: string }) {
  const children = NAV_FOOTER[0].children ?? [];
  const items = [
    { key: "instellingen", label: "Algemeen", href: "/instellingen", perms: ["instellingen.bekijken"] },
    ...children.filter((c) => c.status === "beschikbaar").map((c) => ({ key: c.key, label: c.label, href: c.href, perms: c.permissions ?? [] })),
  ].filter((i) => i.perms.some((p) => can(user, p as Permission)));
  return (
    <nav aria-label="Instellingen" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border px-1 [scrollbar-width:none]">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined}
          className={cn("-mb-px shrink-0 border-b-2 px-2.5 py-2 text-[13px] whitespace-nowrap",
            active === i.key ? "border-accent font-medium text-text" : "border-transparent text-muted hover:text-text")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

/** Eerste instellingenpagina waar de gebruiker bij mag (voor doorsturen). */
export function firstSettingsHref(user: CurrentUser): string | null {
  if (can(user, "instellingen.bekijken")) return "/instellingen";
  const c = (NAV_FOOTER[0].children ?? []).find((x) => x.status === "beschikbaar" && (x.permissions ?? []).some((p) => can(user, p as Permission)));
  return c?.href ?? null;
}
