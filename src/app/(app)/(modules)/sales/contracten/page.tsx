import Link from "next/link";
import { FileSignature, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, StatTile } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { FilterBar } from "@/components/ui/controls";
import { cn } from "@/lib/cn";
import { formatCents, formatDate } from "@/lib/format";
import { CONTRACT_STATUS, contractCode } from "@/lib/contracts";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listContracts } from "@/server/contracts";

export const metadata = { title: "Contracten" };

const TABS = [["", "Lopend"], ["signaal", "Actie nodig"], ["concept", "Concept"], ["afgerond", "Beëindigd"], ["alle", "Alle"]] as const;

export default async function ContractsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("contracten.bekijken");
  const sp = await searchParams;
  const tab = sp.status ?? "";
  const [rows, running] = await Promise.all([
    listContracts(me, { q: sp.q, status: tab === "signaal" ? undefined : tab, signal: tab === "signaal" ? "1" : undefined }),
    listContracts(me),
  ]);
  const mrr = running.reduce((s, c) => s + c.monthlyCents, 0);
  const signals = running.filter((c) => c.signal);
  return (
    <>
      <PageHeader title="Contracten" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Contracten" }]}
        description="Contracten en abonnementen met looptijd, opzegtermijn, inbegrepen uren en terugkerende bedragen (excl. btw)."
        actions={can(me, "contracten.aanmaken") ? <Link href="/sales/contracten/nieuw" className={buttonClasses("primary", "sm")}><Plus className="size-4" />Nieuw contract</Link> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Lopende contracten" value={running.length} />
        <StatTile label="Terugkerend per maand" value={formatCents(mrr, { rounded: true })} sub="kwartaal en jaar omgerekend" />
        <StatTile label="Per jaar" value={formatCents(running.reduce((s, c) => s + c.yearCents, 0), { rounded: true })} />
        <StatTile label="Actie nodig" value={signals.length} sub="opzeg- of einddatum in zicht" />
      </div>
      <FilterBar>
        {TABS.map(([k, l]) => (
          <Link key={k} href={k ? `/sales/contracten?status=${k}` : "/sales/contracten"} aria-current={tab === k ? "page" : undefined}
            className={cn("rounded-full border px-3 py-1 text-[13px]", tab === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text")}>{l}</Link>
        ))}
      </FilterBar>
      <div className="h-3" />
      {rows.length === 0 ? (
        <Card><EmptyState icon={FileSignature} title="Geen contracten" description="Maak een contract aan, of draag een geaccepteerde offerte over naar een contract." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-[13.5px]" aria-label="Contracten">
            <thead className="border-b border-border text-left text-[12px] text-muted">
              <tr><th className="px-4 py-2 font-medium">Contract</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 text-right font-medium">Per maand</th><th className="hidden px-3 py-2 font-medium md:table-cell">Looptijd</th><th className="hidden px-3 py-2 font-medium lg:table-cell">Signaal</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-2.5">
                    <Link href={`/sales/contracten/${c.id}`} className="font-medium hover:text-accent">{c.title}</Link>
                    <div className="text-[12.5px] text-muted">{contractCode(c.number)} · {c.client.name}{c.owner ? ` · ${c.owner.name}` : ""}</div>
                  </td>
                  <td className="px-3 py-2.5"><Badge tone={CONTRACT_STATUS[c.status].tone}>{CONTRACT_STATUS[c.status].label}</Badge></td>
                  <td className="tabular px-3 py-2.5 text-right">{c.monthlyCents ? formatCents(c.monthlyCents) : "–"}</td>
                  <td className="hidden px-3 py-2.5 text-muted md:table-cell">{formatDate(c.startDate)} – {c.noticeEffectiveAt ? formatDate(c.noticeEffectiveAt) : c.endDate ? formatDate(c.endDate) : "onbepaalde tijd"}{c.autoRenew && c.endDate && !c.noticeEffectiveAt ? " (verlengt)" : ""}</td>
                  <td className="hidden px-3 py-2.5 lg:table-cell">{c.signal ? <span className={c.signal.days < 0 ? "text-danger" : "text-warning"}>{c.signal.kind === "notice" ? "Opzeggen uiterlijk" : "Loopt af"} {formatDate(c.signal.date)}</span> : <span className="text-muted">–</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
