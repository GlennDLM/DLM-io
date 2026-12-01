import Link from "next/link";
import { ArrowRight, CircleDashed, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ALL_MODULES, PHASES } from "@/lib/navigation";
import { ICONS } from "@/lib/icons";
import { formatDateLong } from "@/lib/format";
import { getCompanySettings } from "@/server/settings";

export const metadata = { title: "Dashboard" };

/**
 * Fase 1: het dashboard toont alleen wat echt bestaat (beschikbare modules en
 * de roadmapstatus). Persoonlijke widgets per medewerker komen in fase 3;
 * bedrijfscijfers pas zodra de onderliggende modules gegevens registreren.
 */
export default async function DashboardPage() {
  const settings = await getCompanySettings();
  const done = PHASES.filter((p) => p.done).length;
  const pct = Math.round((done / PHASES.length) * 100);
  const available = ALL_MODULES.filter((m) => m.status === "beschikbaar");
  const groups = [...new Set(PHASES.map((p) => p.group))];

  return (
    <>
      <PageHeader title="Dashboard" description={`${settings.companyName} · ${formatDateLong(new Date())}`} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ontwikkelroadmap" description={`${done} van de ${PHASES.length} fases afgerond`}
            actions={<Badge tone="accent">Fase 1 in ontwikkeling</Badge>} />
          <CardBody>
            <div className="mb-5 h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Voortgang roadmap">
              <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
            </div>
            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {groups.map((g) => (
                <div key={g}>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">{g}</p>
                  <ul className="space-y-1">
                    {PHASES.filter((p) => p.group === g).map((p) => (
                      <li key={p.nr} className="flex items-center gap-2 text-[13px]">
                        {p.done ? <CheckCircle2 className="size-3.5 text-success" aria-label="afgerond" /> : <CircleDashed className={`size-3.5 ${p.nr === 1 ? "text-accent" : "text-subtle"}`} aria-label="open" />}
                        <span className="w-5 tabular text-subtle">{p.nr}</span>
                        <span className={p.nr === 1 ? "font-medium text-text" : "text-muted"}>{p.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Nu beschikbaar" description="Werkende onderdelen in deze versie" />
          <ul className="divide-y divide-border">
            {available.map((m) => {
              const Icon = ICONS[m.icon];
              return (
                <li key={m.key}>
                  <Link href={m.href} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                    <span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent"><Icon className="size-4" /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-text">{m.label}</span>
                      <span className="block truncate text-xs text-muted">{m.description}</span>
                    </span>
                    <ArrowRight className="size-4 text-subtle" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
          <CardBody className="border-t border-border">
            <p className="text-xs text-muted">Je persoonlijke dashboard met taken, agenda en bedrijfscijfers verschijnt hier zodra de betreffende modules gebouwd zijn (vanaf fase 3).</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
