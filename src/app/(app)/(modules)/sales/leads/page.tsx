import Link from "next/link";
import { Target } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { formatCents } from "@/lib/format";
import { leadCode } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { leadFormOptions, listLeads } from "@/server/sales";
import { NewLeadButton } from "../lead-form";
import { FollowUp } from "../pipeline/pipeline-board";
import { LeadFilters } from "./lead-filters";

export const metadata = { title: "Leads & kansen" };

export default async function LeadsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("sales.bekijken");
  const sp = await searchParams;
  const [leads, options] = await Promise.all([
    listLeads(me, { q: sp.q, owner: sp.van === "mij" ? "me" : sp.van, kind: sp.soort, stage: sp.fase, open: sp.status === "afgerond" ? undefined : "1" }),
    leadFormOptions(me),
  ]);
  const rows = sp.status === "afgerond" ? leads.filter((l) => l.closed) : leads;
  return (
    <>
      <PageHeader title="Leads & kansen" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Leads & kansen" }]}
        description="Nieuwe leads en commerciële kansen bij bestaande klanten, met opvolging."
        actions={<div className="flex gap-2">
          <Link href="/sales/pipeline" className={buttonClasses("secondary", "sm")}>Pipeline</Link>
          {can(me, "sales.aanmaken") && <NewLeadButton options={options} openInitially={sp.nieuw === "1"} />}
        </div>} />
      <LeadFilters stages={options.stages} staff={options.canAssign ? options.staff : []} />
      {rows.length === 0 ? (
        <Card><EmptyState icon={Target} title={sp.q || sp.fase || sp.soort ? "Geen leads gevonden" : "Nog geen leads"} description="Leg nieuwe leads vast of signaleer een kans bij een bestaande klant." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-[13.5px]" aria-label="Leads">
            <thead className="border-b border-border text-left text-[12px] text-muted">
              <tr><th className="px-4 py-2 font-medium">Lead of kans</th><th className="px-3 py-2 font-medium">Fase</th><th className="hidden px-3 py-2 font-medium md:table-cell">Verantwoordelijke</th><th className="px-3 py-2 text-right font-medium">Waarde</th><th className="hidden px-3 py-2 font-medium lg:table-cell">Opvolging</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((l) => (
                <tr key={l.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-2.5">
                    <Link href={`/sales/leads/${l.id}`} className="font-medium hover:text-accent">{l.title}</Link>
                    <div className="text-[12.5px] text-muted">{leadCode(l.number)} · {l.client?.name ?? l.companyName ?? l.contactName}{l.source ? ` · ${l.source}` : ""}</div>
                  </td>
                  <td className="px-3 py-2.5"><div className="flex flex-wrap items-center gap-1.5">{l.kind === "OPPORTUNITY" && <Badge tone="content">Kans</Badge>}<Badge tone={l.stage.kind === "WON" ? "success" : l.stage.kind === "LOST" ? "neutral" : "accent"}>{l.stage.name}</Badge></div></td>
                  <td className="hidden px-3 py-2.5 md:table-cell">{l.owner?.name ?? "–"}</td>
                  <td className="tabular px-3 py-2.5 text-right">{l.valueCents !== null ? formatCents(l.valueCents, { rounded: true }) : "–"}{!l.closed && <div className="text-[12px] text-muted">{l.probability}%</div>}</td>
                  <td className="hidden px-3 py-2.5 text-[12.5px] text-muted lg:table-cell">{!l.closed ? <FollowUp date={l.followUpAt} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
