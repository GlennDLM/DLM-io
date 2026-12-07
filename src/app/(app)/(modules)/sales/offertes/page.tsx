import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, StatTile } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { formatCents, formatDate } from "@/lib/format";
import { QUOTE_STATUS, quoteCode, type QuoteStatusKey } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listQuotes } from "@/server/quotes";
import { QuoteFilters } from "./quote-filters";

export const metadata = { title: "Offertes" };

export default async function QuotesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("offertes.bekijken");
  const sp = await searchParams;
  const status = sp.status && sp.status in QUOTE_STATUS ? sp.status : undefined;
  const [rows, all] = await Promise.all([listQuotes(me, { q: sp.q, status }), listQuotes(me)]);
  const open = all.filter((q) => q.status === "SENT" || q.status === "VIEWED");
  const review = all.filter((q) => q.status === "IN_REVIEW");
  const accepted = all.filter((q) => q.status === "ACCEPTED");
  const decided = all.filter((q) => ["ACCEPTED", "REJECTED", "EXPIRED"].includes(q.status)).length;
  return (
    <>
      <PageHeader title="Offertes" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Offertes" }]}
        description="Alle offertes met status, versies en bedragen (excl. btw)."
        actions={can(me, "offertes.aanmaken") ? <Link href="/sales/offertes/nieuw" className={buttonClasses("primary", "sm")}><Plus className="size-4" />Nieuwe offerte</Link> : undefined} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Uitstaand" value={open.length} sub={formatCents(open.reduce((s, q) => s + q.firstYearCents, 0), { rounded: true }) + " eerste jaar"} />
        <StatTile label="Ter controle" value={review.length} />
        <StatTile label="Geaccepteerd" value={accepted.length} sub={formatCents(accepted.reduce((s, q) => s + q.firstYearCents, 0), { rounded: true }) + " eerste jaar"} />
        <StatTile label="Scoringspercentage" value={decided ? `${Math.round((accepted.length / decided) * 100)}%` : "–"} sub="geaccepteerd van beantwoord/verlopen" />
      </div>
      <QuoteFilters />
      {rows.length === 0 ? (
        <Card><EmptyState icon={FileText} title={sp.q || status ? "Geen offertes gevonden" : "Nog geen offertes"} description="Maak een offerte vanuit een lead, een klant of hier." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-[13.5px]" aria-label="Offertes">
            <thead className="border-b border-border text-left text-[12px] text-muted">
              <tr><th className="px-4 py-2 font-medium">Offerte</th><th className="px-3 py-2 font-medium">Status</th><th className="px-3 py-2 text-right font-medium">Eenmalig</th><th className="hidden px-3 py-2 text-right font-medium md:table-cell">Per maand</th><th className="hidden px-3 py-2 font-medium lg:table-cell">Geldig tot</th></tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((q) => (
                <tr key={q.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-2.5">
                    <Link href={`/sales/offertes/${q.id}`} className="font-medium hover:text-accent">{q.title}</Link>
                    <div className="text-[12.5px] text-muted">{quoteCode(q.number)}{q.version > 1 ? ` · v${q.version}` : ""} · {q.party}{q.owner ? ` · ${q.owner.name}` : ""}</div>
                  </td>
                  <td className="px-3 py-2.5"><Badge tone={QUOTE_STATUS[q.status as QuoteStatusKey].tone}>{QUOTE_STATUS[q.status as QuoteStatusKey].label}</Badge></td>
                  <td className="tabular px-3 py-2.5 text-right">{q.onceCents ? formatCents(q.onceCents) : "–"}</td>
                  <td className="tabular hidden px-3 py-2.5 text-right md:table-cell">{q.monthlyCents ? formatCents(q.monthlyCents) : "–"}</td>
                  <td className="hidden px-3 py-2.5 text-muted lg:table-cell">{formatDate(q.validUntil)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
