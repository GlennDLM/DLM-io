import Link from "next/link";
import { ClipboardCheck, Plus, Settings2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Card, StatTile } from "@/components/ui/card";
import { FilterBar } from "@/components/ui/controls";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listOnboardings } from "@/server/onboarding";
import { ONBOARDING_STATUS } from "@/lib/onboarding";

export const metadata = { title: "Onboarding" };

const TABS = [["", "Lopend"], ["afgerond", "Afgerond"], ["geannuleerd", "Geannuleerd"], ["alle", "Alle"]] as const;

export default async function OnboardingListPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("onboarding.bekijken");
  const sp = await searchParams;
  const tab = sp.status ?? "";
  const [rows, open] = await Promise.all([listOnboardings(me, { status: tab, q: sp.q }), tab ? listOnboardings(me) : null]);
  const running = open ?? rows;
  return (
    <>
      <PageHeader title="Onboarding" breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: "Onboarding" }]}
        description="Wat we van nieuwe klanten nodig hebben: gegevens, bestanden en toegang. De klant levert aan via een persoonlijke intakelink."
        actions={<div className="flex gap-2">
          {can(me, "instellingen.bewerken") && <Link href="/klanten/onboarding/templates" className={buttonClasses("secondary", "sm")}><Settings2 className="size-4" />Templates</Link>}
          {can(me, "onboarding.aanmaken") && <Link href="/klanten/onboarding/nieuw" className={buttonClasses("primary", "sm")}><Plus className="size-4" />Nieuwe onboarding</Link>}
        </div>} />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <StatTile label="Lopende trajecten" value={running.length} />
        <StatTile label="Te controleren" value={running.reduce((s, o) => s + o.progress.toReview, 0)} sub="aangeleverd door klanten" />
        <StatTile label="Blokkeren een project" value={running.filter((o) => o.blocking && o.project).length} sub="ontbrekende informatie" />
      </div>
      <FilterBar>
        {TABS.map(([k, l]) => (
          <Link key={k} href={k ? `/klanten/onboarding?status=${k}` : "/klanten/onboarding"} aria-current={tab === k ? "page" : undefined}
            className={cn("rounded-full border px-3 py-1 text-[13px]", tab === k ? "border-accent bg-accent-soft font-medium text-accent" : "border-border text-muted hover:text-text")}>{l}</Link>
        ))}
      </FilterBar>
      <div className="h-3" />
      {rows.length === 0 ? (
        <Card><EmptyState icon={ClipboardCheck} title="Geen onboardings" description="Start een onboarding voor een nieuwe klant, of draag een geaccepteerde offerte over naar uitvoering." /></Card>
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-[13.5px]" aria-label="Onboardings">
            <thead className="border-b border-border text-left text-[12px] text-muted"><tr><th className="px-4 py-2 font-medium">Onboarding</th><th className="px-3 py-2 font-medium">Status</th><th className="w-44 px-3 py-2 font-medium">Voortgang</th><th className="hidden px-3 py-2 font-medium md:table-cell">Aandacht</th><th className="hidden px-3 py-2 font-medium lg:table-cell">Deadline</th></tr></thead>
            <tbody className="divide-y divide-border">
              {rows.map((o) => (
                <tr key={o.id} className="hover:bg-surface-2/50">
                  <td className="px-4 py-2.5"><Link href={`/klanten/onboarding/${o.id}`} className="font-medium hover:text-accent">{o.title}</Link><div className="text-[12.5px] text-muted">{o.client.name}{o.owner ? ` · ${o.owner.name}` : ""}{o.project ? ` · ${o.project.name}` : ""}</div></td>
                  <td className="px-3 py-2.5"><Badge tone={ONBOARDING_STATUS[o.status].tone}>{ONBOARDING_STATUS[o.status].label}</Badge></td>
                  <td className="px-3 py-2.5"><Progress value={o.progress.percent} label={`Voortgang ${o.title}`} tone={o.progress.percent === 100 ? "success" : "accent"} /></td>
                  <td className="hidden px-3 py-2.5 text-[12.5px] md:table-cell">
                    {o.progress.toReview > 0 && <span className="mr-2 text-warning">{o.progress.toReview} te controleren</span>}
                    {o.blocking > 0 && o.status === "OPEN" && <span className="text-danger">{o.blocking} blokkerend</span>}
                    {!o.progress.toReview && !(o.blocking && o.status === "OPEN") && <span className="text-muted">–</span>}
                  </td>
                  <td className="hidden px-3 py-2.5 text-muted lg:table-cell">{o.dueDate ? formatDate(o.dueDate) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  );
}
