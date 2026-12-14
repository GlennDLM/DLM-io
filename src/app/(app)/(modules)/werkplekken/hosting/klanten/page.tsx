import Link from "next/link";
import { PiggyBank } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";
import { requirePagePermission } from "@/server/auth/current-user";
import { profitByClient } from "@/server/hosting";

export const metadata = { title: "Per klant · Hosting & domeinen" };

export default async function ProfitPage() {
  const me = await requirePagePermission("hosting.bekijken");
  await requirePagePermission("financien.bekijken");
  const rows = await profitByClient(me);
  const tot = rows.reduce((s, r) => ({ price: s.price + r.price, cost: s.cost + r.cost }), { price: 0, cost: 0 });
  const missing = rows.reduce((s, r) => s + r.missingCost + r.missingPrice, 0);
  return (
    <>
      <PageHeader title="Winstgevendheid per klant" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Hosting & domeinen", href: "/werkplekken/hosting" }, { label: "Per klant" }]}
        description="Lopende hosting, domeinen, e-mail en licenties omgerekend naar bedragen per maand, excl. btw. Eenmalige posten tellen niet mee." />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Omzet per maand", tot.price], ["Kosten per maand", tot.cost], ["Marge per maand", tot.price - tot.cost], ["Marge per jaar", (tot.price - tot.cost) * 12]].map(([l, v]) => (
          <div key={l as string} className="rounded-xl border border-border bg-surface p-4"><p className="text-xs text-muted">{l}</p><p className={cn("mt-1 text-xl font-semibold tabular", (v as number) < 0 && "text-danger")}>{formatCents(v as number, { rounded: true })}</p></div>
        ))}
      </div>
      {missing > 0 && <p className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-4 py-2.5 text-[13px]">Bij {missing} {missing === 1 ? "post ontbreekt" : "posten ontbreekt"} een inkoop- of verkoopprijs. Die tellen als € 0, dus de marge kan afwijken.</p>}
      <Card>
        <DataTable caption="Winstgevendheid per klant" rows={rows} rowKey={(r) => r.clientId ?? "intern"}
          empty={<EmptyState icon={PiggyBank} title="Nog geen bedragen" description="Vul inkoop- en verkoopprijzen in bij hosting en domeinen." />}
          columns={[
            { key: "client", header: "Klant", cell: (r) => r.clientId ? <Link href={`/werkplekken/hosting?klant=${r.clientId}`} className="font-medium hover:text-accent">{r.name}</Link> : <Link href="/werkplekken/hosting?klant=intern" className="text-muted hover:text-accent">{r.name}</Link> },
            { key: "items", header: "Posten", cell: (r) => <span className="tabular">{r.items}{r.domains ? <span className="text-xs text-muted"> ({r.domains} domein{r.domains === 1 ? "" : "en"})</span> : null}</span>, hideOnMobile: true },
            { key: "price", header: "Omzet p/m", cell: (r) => <span className="tabular">{formatCents(r.price)}</span> },
            { key: "cost", header: "Kosten p/m", cell: (r) => <span className="tabular text-muted">{formatCents(r.cost)}</span>, hideOnMobile: true },
            { key: "margin", header: "Marge p/m", cell: (r) => <span className={cn("tabular font-medium", r.margin < 0 && "text-danger")}>{formatCents(r.margin)}{r.price > 0 ? <span className="ml-1 text-xs font-normal text-muted">({Math.round((r.margin / r.price) * 100)}%)</span> : null}</span> },
            { key: "missing", header: "Ontbreekt", cell: (r) => r.missingCost + r.missingPrice ? <span className="text-xs text-warning">{[r.missingCost && `${r.missingCost} inkoop`, r.missingPrice && `${r.missingPrice} verkoop`].filter(Boolean).join(", ")}</span> : <span className="text-subtle">–</span>, hideOnMobile: true },
          ]} />
      </Card>
    </>
  );
}
