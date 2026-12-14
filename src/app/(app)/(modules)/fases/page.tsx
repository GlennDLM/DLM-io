import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleDashed } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PHASES } from "@/lib/navigation";
import { PHASE_LOG } from "@/lib/phase-log";
import { can, requireUser } from "@/server/auth/current-user";

export const metadata = { title: "Fases" };

/** Overzicht per opgeleverde fase: wat er is gebouwd en waar je het vindt. Links alleen voor wie het onderdeel mag zien. */
export default async function FasesPage() {
  const me = await requireUser();
  // Nieuwste eerst; subfases (12A, 12B …) delen een nummer, de laatst toegevoegde staat bovenaan
  const logs = PHASE_LOG.map((p, i) => ({ ...p, i })).sort((a, b) => b.nr - a.nr || b.i - a.i);
  const firstOf = new Map<number, number>();
  for (const p of logs) if (!firstOf.has(p.nr)) firstOf.set(p.nr, p.i); // #fase-12 wijst naar de nieuwste subfase
  const built = new Set(PHASE_LOG.map((p) => p.nr));
  const upcoming = PHASES.filter((p) => !built.has(p.nr));
  return (
    <>
      <PageHeader
        title="Fases"
        description="Wat er per fase van het masterplan is gebouwd en waar je het in de Workspace vindt."
        breadcrumbs={[{ label: "Fases" }]}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          {logs.map((p) => (
            <Card key={p.version} id={firstOf.get(p.nr) === p.i ? `fase-${p.nr}` : `fase-${p.nr}-${p.version}`} className="scroll-mt-20">
              <CardHeader
                title={<span className="flex items-center gap-2"><span className="tabular text-subtle">Fase {p.nr}</span> {p.title}</span>}
                description={`Versie ${p.version} · ${p.date}`}
                actions={<Badge tone={p.status === "Live" ? "success" : "warning"} dot>{p.status}</Badge>}
              />
              <CardBody>
                <ul className="divide-y divide-border">
                  {p.items.map((it, i) => {
                    const href = it.href && (!it.permission || can(me, it.permission)) ? it.href : null;
                    return (
                      <li key={i} className="grid gap-1 py-2.5 sm:grid-cols-[1fr_minmax(0,0.9fr)] sm:gap-4">
                        <span className="text-sm">{it.what}</span>
                        <span className="text-[13px] text-muted">
                          {href ? (
                            <Link href={href} className="inline-flex items-center gap-1 text-accent hover:underline">
                              {it.where} <ArrowRight className="size-3.5 shrink-0" />
                            </Link>
                          ) : it.where}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </CardBody>
            </Card>
          ))}
        </div>
        <Card className="h-fit">
          <CardHeader title="Alle fases" description={`${PHASES.filter((p) => p.done).length} van ${PHASES.length} afgerond`} />
          <CardBody>
            <ul className="space-y-1">
              {PHASES.map((p) => (
                <li key={p.nr} className="flex items-center gap-2 text-[13px]">
                  {p.done ? <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-label="afgerond" /> : <CircleDashed className="size-3.5 shrink-0 text-subtle" aria-label="open" />}
                  <span className="w-5 tabular text-subtle">{p.nr}</span>
                  {built.has(p.nr) ? <a href={`#fase-${p.nr}`} className="hover:underline">{p.title}</a> : <span className="text-muted">{p.title}</span>}
                </li>
              ))}
            </ul>
            {upcoming.length > 0 && <p className="mt-3 text-xs text-subtle">Nieuwe fases verschijnen hier zodra ze zijn opgeleverd.</p>}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
