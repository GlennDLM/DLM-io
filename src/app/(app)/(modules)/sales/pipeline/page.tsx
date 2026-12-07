import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { StatTile } from "@/components/ui/card";
import { buttonClasses } from "@/components/ui/button";
import { formatCents } from "@/lib/format";
import { weighted } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { canManageStages, leadFormOptions, listLeads, stages } from "@/server/sales";
import { NewLeadButton } from "../lead-form";
import { PipelineBoard } from "./pipeline-board";
import { StageManager } from "./stage-manager";

export const metadata = { title: "Salespipeline" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("sales.bekijken");
  const sp = await searchParams;
  const filters = { owner: sp.van === "mij" ? "me" : undefined, kind: sp.soort };
  const [leads, stageRows, options] = await Promise.all([listLeads(me, filters), stages(), leadFormOptions(me)]);
  const open = leads.filter((l) => !l.closed);
  const total = open.reduce((s, l) => s + (l.valueCents ?? 0), 0);
  const weightedTotal = open.reduce((s, l) => s + weighted(l.valueCents, l.probability), 0);
  const won = leads.filter((l) => l.stage.kind === "WON");
  const decided = leads.filter((l) => l.stage.kind !== "OPEN").length;
  const chip = (label: string, params: Record<string, string | undefined>) => {
    const next = new URLSearchParams(Object.entries({ van: sp.van, soort: sp.soort, ...params }).filter(([, v]) => v) as [string, string][]);
    const active = Object.entries(params).every(([k, v]) => (sp[k] ?? undefined) === v);
    return <Link key={label} href={`/sales/pipeline${next.size ? `?${next}` : ""}`} aria-current={active ? "true" : undefined} className={`rounded-full border px-3 py-1 text-[13px] ${active ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text"}`}>{label}</Link>;
  };
  return (
    <>
      <PageHeader title="Salespipeline" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Pipeline" }]}
        description="Leads en commerciële kansen per fase. Sleep een kaart naar een andere fase."
        actions={<div className="flex gap-2">
          <Link href="/sales/leads" className={buttonClasses("secondary", "sm")}>Lijst</Link>
          {canManageStages(me) && <StageManager stages={stageRows.map((s) => ({ id: s.id, name: s.name, kind: s.kind, probability: s.probability }))} />}
          {can(me, "sales.aanmaken") && <NewLeadButton options={options} openInitially={sp.nieuw === "1"} />}
        </div>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Open leads en kansen" value={open.length} />
        <StatTile label="Verwachte waarde (open)" value={formatCents(total, { rounded: true })} />
        <StatTile label="Gewogen waarde" value={formatCents(weightedTotal, { rounded: true })} sub="waarde × verkoopkans" />
        <StatTile label="Gewonnen" value={won.length} sub={decided ? `${Math.round((won.length / decided) * 100)}% van de afgeronde` : undefined} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2" aria-label="Filters">
        {chip("Iedereen", { van: undefined })}{chip("Van mij", { van: "mij" })}
        <span className="mx-1 w-px bg-border" />
        {chip("Leads en kansen", { soort: undefined })}{chip("Alleen leads", { soort: "LEAD" })}{chip("Alleen kansen", { soort: "OPPORTUNITY" })}
      </div>
      <PipelineBoard leads={leads} stages={stageRows.map((s) => ({ id: s.id, name: s.name, kind: s.kind }))} canEdit={can(me, "sales.bewerken")} />
    </>
  );
}
