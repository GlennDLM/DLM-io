import Link from "next/link";
import { ArrowRight, CircleDashed, CheckCircle2 } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrandMark, BrandPattern } from "@/components/brand/logo";
import { ALL_MODULES, PHASES, canSee } from "@/lib/navigation";
import { can, requireUser } from "@/server/auth/current-user";
import type { Permission } from "@/lib/permissions";
import { ICONS } from "@/lib/icons";
import { formatDateLong } from "@/lib/format";
import { getCompanySettings } from "@/server/settings";

export const metadata = { title: "Dashboard" };

/**
 * Het dashboard toont alleen wat echt bestaat (beschikbare modules en de
 * roadmapstatus). Persoonlijke widgets per medewerker komen in fase 3;
 * bedrijfscijfers pas zodra de onderliggende modules gegevens registreren.
 */
export default async function DashboardPage() {
  const [me, settings] = await Promise.all([requireUser(), getCompanySettings()]);
  const done = PHASES.filter((p) => p.done).length;
  const pct = Math.round((done / PHASES.length) * 100);
  const next = PHASES.find((p) => !p.done);
  const available = ALL_MODULES.filter((m) => m.status === "beschikbaar" && canSee(m, (p) => can(me, p as Permission)));
  const hour = Number(new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "numeric" }).format(new Date()));
  const greeting = hour < 12 ? "Goedemorgen" : hour < 18 ? "Goedemiddag" : "Goedenavond";
  const groups = [...new Set(PHASES.map((p) => p.group))];

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-leaf bg-brand-raspberry px-6 py-7 text-brand-linen sm:px-8">
        <BrandPattern className="text-brand-berry opacity-45" size={1200} />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[13px] text-brand-linen/75">{formatDateLong(new Date())}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">{greeting}, {me.name.split(" ")[0]}</h1>
            <p className="mt-1 max-w-xl text-sm text-brand-linen/80">De centrale werkomgeving van {settings.companyName}. Nieuwe onderdelen verschijnen hier zodra ze per fase zijn opgeleverd.</p>
          </div>
          <div className="flex items-center gap-3 rounded-lg bg-brand-prussian/25 px-4 py-3 backdrop-blur-sm">
            <BrandMark className="size-8 text-brand-linen" />
            <div className="text-[13px] leading-tight">
              <p className="font-semibold">{done} van {PHASES.length} fases afgerond</p>
              {next && <p className="text-brand-linen/75">Volgende: fase {next.nr} – {next.title}</p>}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Ontwikkelroadmap" description={`${done} van de ${PHASES.length} fases afgerond`}
            actions={next ? <Badge tone="accent">Fase {next.nr} start na opdracht</Badge> : undefined} />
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
                        {p.done ? <CheckCircle2 className="size-3.5 text-success" aria-label="afgerond" /> : <CircleDashed className={`size-3.5 ${p.nr === next?.nr ? "text-accent" : "text-subtle"}`} aria-label="open" />}
                        <span className="w-5 tabular text-subtle">{p.nr}</span>
                        <span className={p.done ? "text-text" : p.nr === next?.nr ? "font-medium text-text" : "text-muted"}>{p.title}</span>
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
