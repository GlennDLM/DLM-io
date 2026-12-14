import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { ALL_MODULES, DOMAINS, canSee } from "@/lib/navigation";
import { ICONS } from "@/lib/icons";
import { can, requireUser } from "@/server/auth/current-user";
import type { Permission } from "@/lib/permissions";

export const metadata = { title: "Werkplekken" };

/** Overzicht van de vakgebied-werkplekken (fase 12): werkende werkplekken klikbaar, de rest met de subfase waarin hij komt. */
export default async function WorkplacesPage() {
  const me = await requireUser();
  const parent = ALL_MODULES.find((m) => m.key === "werkplekken")!;
  const items = parent.children ?? [];
  return (
    <>
      <PageHeader title="Werkplekken" breadcrumbs={[{ label: "Werkplekken" }]} description="Een eigen werkplek per vakgebied, bovenop de gedeelde klanten, projecten, taken en uren." />
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Werkplekken">
        {items.map((w) => {
          const Icon = ICONS[w.icon];
          const ready = w.status === "beschikbaar" && canSee(w, (p) => can(me, p as Permission));
          const body = (
            <Card className={ready ? "h-full p-4 transition-colors hover:border-border-strong" : "h-full p-4 opacity-70"}>
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-muted"><Icon className="size-5" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{w.label}</p>
                  <p className="mt-0.5 text-[13px] text-muted">{w.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {w.domain && <Badge tone={w.domain}>{DOMAINS[w.domain]}</Badge>}
                    {w.status === "beschikbaar" ? (ready ? <Badge tone="success">Beschikbaar</Badge> : <Badge>Geen toegang</Badge>) : <Badge>Gepland · fase {w.phase}</Badge>}
                  </div>
                </div>
              </div>
            </Card>
          );
          return <li key={w.key}>{ready || w.status === "gepland" ? <Link href={w.href} className="block h-full">{body}</Link> : body}</li>;
        })}
      </ul>
    </>
  );
}
