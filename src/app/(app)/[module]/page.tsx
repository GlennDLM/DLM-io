import { notFound } from "next/navigation";
import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ALL_MODULES, DOMAINS, PHASES, parentOf } from "@/lib/navigation";
import { ICONS } from "@/lib/icons";

/**
 * Vangt routes van onderdelen die nog niet gebouwd zijn. Toont eerlijk in welke
 * fase het onderdeel komt – geen nepdata of niet-werkende knoppen.
 * Onbekende routes geven een 404 (zie middleware).
 */
export default async function PlannedModulePage({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  const mod = ALL_MODULES.find((m) => m.href === `/${slug}` && m.status === "gepland");
  if (!mod) notFound();
  const parent = parentOf(mod);
  const phase = PHASES.find((p) => p.nr === parseInt(mod.phase, 10));
  const ModIcon = ICONS[mod.icon];

  return (
    <>
      <PageHeader title={mod.label} breadcrumbs={parent ? [{ label: parent.label, href: parent.href }, { label: mod.label }] : [{ label: mod.label }]} />
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <div className="mb-4 flex size-14 items-center justify-center rounded-leaf bg-surface-2 text-muted">
          <ModIcon className="size-6" aria-hidden />
        </div>
        <Badge tone="neutral">Gepland · fase {mod.phase}</Badge>
        <h2 className="mt-3 text-base font-semibold text-text">Dit onderdeel is nog niet gebouwd</h2>
        <p className="mt-1.5 max-w-md text-sm text-muted">{mod.description}</p>
        {phase && <p className="mt-1 text-[13px] text-subtle">Onderdeel van fase {phase.nr} – {phase.title}.</p>}
        {mod.children && mod.children.length > 0 && (
          <div className="mt-6 w-full max-w-md text-left">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Komt hieronder</p>
            <ul className="divide-y divide-border rounded-lg border border-border">
              {mod.children.map((c) => {
                const Icon = ICONS[c.icon];
                return (
                  <li key={c.key}>
                    <Link href={c.href} className="flex items-center gap-3 px-3.5 py-2.5 text-sm hover:bg-surface-2/60">
                      <Icon className="size-4 text-muted" aria-hidden />
                      <span className="flex-1">{c.label}</span>
                      {c.domain && <Badge tone={c.domain}>{DOMAINS[c.domain]}</Badge>}
                      <span className="text-xs text-subtle">fase {c.phase}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <Link href="/" className={buttonClasses("secondary", "md", "mt-6")}>Terug naar dashboard</Link>
      </Card>
    </>
  );
}

// Bewust een route met één segment ([module]) in plaats van een catch-all ([...slug]):
// bij het verlaten van een catch-all naast de (modules)-routegroep bleef de router
// in Next.js af en toe op de oude pagina hangen. Onbekende routes → 404 via middleware.

export async function generateMetadata({ params }: { params: Promise<{ module: string }> }) {
  const { module: slug } = await params;
  return { title: ALL_MODULES.find((m) => m.href === `/${slug}`)?.label ?? "Niet gevonden" };
}
