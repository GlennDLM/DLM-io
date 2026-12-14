import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCents } from "@/lib/format";
import { HOSTING_KIND } from "@/lib/hosting";
import { requirePagePermission } from "@/server/auth/current-user";
import { canFinance, upcomingRenewals } from "@/server/hosting";
import { Money, RenewalCell } from "../hosting-ui";

export const metadata = { title: "Verlengingen · Hosting & domeinen" };

const monthLabel = (ym: string) => new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));

export default async function RenewalsPage({ searchParams }: { searchParams: Promise<{ dagen?: string }> }) {
  const me = await requirePagePermission("hosting.bekijken");
  const days = [30, 90, 180, 365].includes(Number((await searchParams).dagen)) ? Number((await searchParams).dagen) : 90;
  const rows = await upcomingRenewals(me, days);
  const finance = canFinance(me);
  const overdue = rows.filter((r) => r.renewalState === "overdue");
  const groups = new Map<string, typeof rows>();
  for (const r of rows.filter((r) => r.renewalState !== "overdue")) groups.set(r.renewalDate!.slice(0, 7), [...(groups.get(r.renewalDate!.slice(0, 7)) ?? []), r]);
  const sections: [string, string, typeof rows][] = [...(overdue.length ? [["verlopen", "Verlopen, actie nodig", overdue] as [string, string, typeof rows]] : []), ...[...groups].map(([k, v]) => [k, monthLabel(k), v] as [string, string, typeof rows])];
  return (
    <>
      <PageHeader title="Verlengingen" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Hosting & domeinen", href: "/werkplekken/hosting" }, { label: "Verlengingen" }]}
        description="Wat de komende tijd verlengd wordt of afloopt, per maand. Opgezegde posten stoppen op de verlengdatum." />
      <nav className="mb-4 flex flex-wrap gap-2 text-[13px]" aria-label="Periode">
        {[30, 90, 180, 365].map((d) => <Link key={d} href={`?dagen=${d}`} aria-current={d === days ? "page" : undefined} className={d === days ? "rounded-full bg-accent px-3 py-1 text-white" : "rounded-full border border-border px-3 py-1 text-muted hover:text-text"}>{d === 365 ? "1 jaar" : `${d} dagen`}</Link>)}
      </nav>
      {sections.length === 0 ? <Card><EmptyState icon={CalendarClock} title="Geen verlengingen" description={`Er verloopt niets in de komende ${days} dagen.`} /></Card> : (
        <div className="space-y-5">
          {sections.map(([key, label, list]) => {
            const total = list.reduce((s, r) => s + (r.status === "CANCELLED" ? 0 : r.priceCents ?? 0), 0);
            const cost = list.reduce((s, r) => s + (r.status === "CANCELLED" ? 0 : r.costCents ?? 0), 0);
            return (
              <Card key={key}>
                <CardHeader title={<span className="capitalize">{label}</span>} description={`${list.length} ${list.length === 1 ? "post" : "posten"} · verkoop ${formatCents(total)}${finance ? ` · inkoop ${formatCents(cost)}` : ""}`} />
                <ul className="divide-y divide-border border-t border-border" aria-label={label}>
                  {list.map((r) => (
                    <li key={r.id} className="grid gap-1 px-5 py-2.5 text-[13px] sm:grid-cols-[7rem_1fr_10rem_8rem] sm:items-center sm:gap-3">
                      <RenewalCell r={r} />
                      <span className="min-w-0">
                        <Link href={`/werkplekken/hosting/${r.id}`} className="block truncate font-medium hover:text-accent">{r.name}</Link>
                        <span className="block truncate text-xs text-muted">{[HOSTING_KIND[r.kind].label, r.client?.name ?? "Intern", r.provider].filter(Boolean).join(" · ")}</span>
                      </span>
                      <span className="text-xs text-muted">{r.status === "CANCELLED" ? "Opgezegd, stopt" : r.autoRenew ? `Automatisch${r.autoInvoice ? " + factuur" : ""}` : "Handmatig verlengen"}</span>
                      <span className="sm:text-right"><Money cents={r.priceCents} interval={r.interval} /></span>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
