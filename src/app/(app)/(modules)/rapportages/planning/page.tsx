import Link from "next/link";
import { CalendarClock, ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { REPORT_FREQUENCY, REPORT_STATUS } from "@/lib/reports";
import { todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { planningOverview, reportFormOptions } from "@/server/reports";
import { ScheduleActions, ScheduleButton } from "./schedule-ui";

export const metadata = { title: "Rapportageplanning" };

const nl = (d: string) => d.split("-").reverse().join("-");
const shift = (month: string, n: number) => { const [y, m] = month.split("-").map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };

export default async function PlanningPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("rapportages.bekijken");
  const sp = await searchParams;
  const current = todayAmsterdam().toISOString().slice(0, 7);
  const month = sp.maand && /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.maand) ? sp.maand : current;
  const [data, options] = await Promise.all([planningOverview(me, month), reportFormOptions(me)]);
  const label = new Intl.DateTimeFormat("nl-NL", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const canManage = can(me, "rapportages.aanmaken");
  const staffName = (id: string) => options.staff.find((s) => s.id === id)?.name ?? "Onbekend";
  const formOptions = { clients: options.clients, templates: options.templates, staff: options.staff };

  return (
    <>
      <PageHeader title="Planning" breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: "Planning" }]}
        description="Welke rapportages deze maand klaar moeten, hoe ver ze zijn en wat er nog ontbreekt."
        actions={canManage ? <ScheduleButton options={formOptions} /> : undefined} />
      <div className="mb-4 flex items-center gap-2">
        <Link href={`?maand=${shift(month, -1)}`} className={buttonClasses("secondary", "sm")} aria-label="Vorige maand"><ChevronLeft className="size-4" /></Link>
        <h2 className="min-w-40 text-center text-[15px] font-semibold capitalize">{label}</h2>
        <Link href={`?maand=${shift(month, 1)}`} className={buttonClasses("secondary", "sm")} aria-label="Volgende maand"><ChevronRight className="size-4" /></Link>
        {month !== current && <Link href="?" className="text-[13px] text-accent hover:underline">Deze maand</Link>}
      </div>

      <Card className="mb-5">
        <CardHeader title="Deze maand" description="Rapportages met een deadline in deze maand." />
        <DataTable caption="Rapportages deze maand" rows={data.rows} rowKey={(r) => r.id}
          empty={<p className="px-5 pb-5 text-sm text-muted">Geen rapportages met een deadline in {label}.</p>}
          columns={[
            { key: "title", header: "Rapportage", cell: (r) => <Link href={`/rapportages/${r.id}`} className="font-medium hover:text-accent">{r.title}</Link> },
            { key: "client", header: "Klant", cell: (r) => r.client.name, hideOnMobile: true },
            { key: "status", header: "Status", cell: (r) => <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge> },
            { key: "missing", header: "Ontbreekt", cell: (r) => r.missing.length ? (
              <span className="text-[13px]">{r.missing.slice(0, 3).join(", ")}{r.missing.length > 3 ? ` +${r.missing.length - 3}` : ""}{r.waitingFor.length ? <span className="block text-xs text-muted">Wacht op {r.waitingFor.map(staffName).join(", ")}</span> : null}</span>
            ) : <span className="text-subtle">–</span>, hideOnMobile: true },
            { key: "owner", header: "Verantwoordelijk", cell: (r) => r.owner?.name ?? "–", hideOnMobile: true },
            { key: "due", header: "Deadline", cell: (r) => r.dueDate ? <span className={cn(r.late && "font-medium text-danger")}>{nl(r.dueDate)}</span> : "–" },
          ]} />
      </Card>

      {data.expected.length > 0 && (
        <Card className="mb-5">
          <CardHeader title="Nog aan te maken" description="Volgens de planning; ze worden automatisch klaargezet op de eerste dag van de maand." />
          <ul className="divide-y divide-border border-t border-border">
            {data.expected.map((e) => (
              <li key={e.scheduleId} className="flex flex-wrap items-center gap-3 px-5 py-3 text-[13px]">
                <div className="min-w-0 flex-1"><p className="font-medium">{e.title}</p><p className="text-xs text-muted">{e.client.name} · deadline {nl(e.dueDate)}{e.owner ? ` · ${e.owner.name}` : ""}</p></div>
                {canManage && month <= current && <ScheduleActions id={e.scheduleId} runOnly />}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHeader title="Terugkerende rapportages" description="Na elke afgelopen periode zet de Workspace de volgende rapportage klaar vanuit het gekozen sjabloon." />
        <DataTable caption="Terugkerende rapportages" rows={data.schedules} rowKey={(s) => s.id}
          empty={<EmptyState icon={CalendarClock} title="Nog geen terugkerende rapportages" description={canManage ? "Voeg een planning toe, bijvoorbeeld een maandrapportage per marketingklant." : undefined} />}
          columns={[
            { key: "title", header: "Planning", cell: (s) => <><span className="block font-medium">{s.title}</span><span className="block text-xs text-muted">{s.client.name} · {s.template.name}</span></> },
            { key: "freq", header: "Frequentie", cell: (s) => REPORT_FREQUENCY[s.frequency], hideOnMobile: true },
            { key: "owner", header: "Verantwoordelijk", cell: (s) => s.owner?.name ?? "–", hideOnMobile: true },
            { key: "last", header: "Laatste", cell: (s) => s.last ? <Link href={`/rapportages/${s.last.id}`} className="hover:text-accent">{s.last.period}</Link> : <span className="text-subtle">–</span>, hideOnMobile: true },
            { key: "state", header: "Status", cell: (s) => s.active ? <Badge tone="success">Actief</Badge> : <Badge>Gepauzeerd</Badge> },
            ...(canManage ? [{ key: "actions", header: "", align: "right" as const, cell: (s: (typeof data.schedules)[number]) => <ScheduleActions id={s.id} schedule={s} options={formOptions} /> }] : []),
          ]} />
      </Card>
    </>
  );
}
