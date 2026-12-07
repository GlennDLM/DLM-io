import Link from "next/link";
import { can, type CurrentUser } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { cn } from "@/lib/cn";

/** Tabbladen binnen Planning & uren; alleen onderdelen waarvoor de gebruiker rechten heeft. */
export function PlanningNav({ user, active }: { user: CurrentUser; active: "agenda" | "teamplanning" | "uren" | "goedkeuren" | "losse-uren" | "facturatie" }) {
  const teamScope = scopeFor(user, "planning.bekijken");
  const items = [
    { key: "uren", label: "Mijn uren", href: "/uren", show: can(user, "uren.bekijken") },
    { key: "losse-uren", label: "Losse uren & meerwerk", href: "/losse-uren", show: can(user, "losse_uren.bekijken") },
    { key: "agenda", label: "Agenda", href: "/agenda", show: true },
    { key: "teamplanning", label: "Teamplanning", href: "/teamplanning", show: !!teamScope && teamScope !== "eigen" },
    { key: "goedkeuren", label: "Uren goedkeuren", href: "/uren/goedkeuren", show: can(user, "uren.goedkeuren") },
  ].filter((i) => i.show);
  return (
    <nav aria-label="Planning en uren" className="-mx-1 mb-6 flex gap-1 overflow-x-auto border-b border-border px-1 [scrollbar-width:none]">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={active === i.key ? "page" : undefined}
          className={cn("-mb-px shrink-0 border-b-2 px-2.5 py-2 text-[13px] whitespace-nowrap", active === i.key ? "border-accent font-medium text-text" : "border-transparent text-muted hover:text-text")}>
          {i.label}
        </Link>
      ))}
    </nav>
  );
}
