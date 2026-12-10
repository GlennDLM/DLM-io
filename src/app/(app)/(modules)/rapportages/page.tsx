import Link from "next/link";
import { FileBarChart, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { cn } from "@/lib/cn";
import { REPORT_STATUS, REPORT_TYPES, reportTypeLabel } from "@/lib/reports";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listReports, reportFormOptions, type ReportRow } from "@/server/reports";
import { ReportFilters } from "./report-filters";

export const metadata = { title: "Rapportages" };

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("rapportages.bekijken");
  const sp = await searchParams;
  const status = sp.status ?? "";
  const year = sp.jaar && /^\d{4}$/.test(sp.jaar) ? Number(sp.jaar) : undefined;
  const [rows, all, options] = await Promise.all([
    listReports(me, { q: sp.q, status: status || undefined, type: sp.type, clientId: sp.klant, year, mine: sp.mijn === "1" }),
    listReports(me, { status: "alle" }),
    reportFormOptions(me),
  ]);
  const count = (fn: (r: ReportRow) => boolean) => all.filter(fn).length;
  const stats = [
    { label: "In bewerking", value: count((r) => ["CONCEPT", "PREPARING"].includes(r.status)), href: "?status=open" },
    { label: "Wacht op input", value: count((r) => r.status === "AWAITING_INPUT"), href: "?status=AWAITING_INPUT" },
    { label: "Ter controle", value: count((r) => r.status === "IN_REVIEW"), href: "?status=IN_REVIEW" },
    { label: "Te laat", value: count((r) => r.late), href: "?status=open", danger: true },
    { label: "Mijn input nodig", value: all.reduce((n, r) => n + (r.myInput ? 1 : 0), 0), href: "?mijn=1" },
  ];
  const years = [...new Set(all.map((r) => Number(r.periodStart.slice(0, 4))))].sort((a, b) => b - a);
  const canCreate = can(me, "rapportages.aanmaken");

  return (
    <>
      <PageHeader title="Rapportages" breadcrumbs={[{ label: "Rapportages" }]} description="Klantrapportages opbouwen uit blokken, laten controleren en veilig delen."
        actions={canCreate ? <Link href="/rapportages/nieuw" className={buttonClasses("primary", "sm")}><Plus className="size-4" />Nieuwe rapportage</Link> : undefined} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
            <p className="text-xs text-muted">{s.label}</p>
            <p className={cn("mt-1 text-2xl font-semibold tabular", s.danger && s.value > 0 && "text-danger")}>{s.value}</p>
          </Link>
        ))}
      </div>
      <ReportFilters status={status} q={sp.q ?? ""} type={sp.type ?? ""} client={sp.klant ?? ""} year={sp.jaar ?? ""} mine={sp.mijn === "1"}
        clients={options.clients.map((c) => ({ value: c.id, label: c.name }))} years={years.map(String)} types={Object.entries(REPORT_TYPES).map(([value, label]) => ({ value, label }))} />
      <Card>
        <DataTable caption="Rapportages" rows={rows} rowKey={(r) => r.id}
          empty={<EmptyState icon={FileBarChart} title="Geen rapportages gevonden" description={canCreate ? "Maak een rapportage vanuit een sjabloon, of zet een terugkerende rapportage klaar in de planning." : "Pas de filters aan."} />}
          columns={[
            { key: "title", header: "Rapportage", cell: (r) => (
              <Link href={`/rapportages/${r.id}`} className="block min-w-0">
                <span className="block font-medium hover:text-accent">{r.title}</span>
                <span className="block text-xs text-muted">{r.code} · {reportTypeLabel(r.type)}</span>
              </Link>
            ) },
            { key: "client", header: "Klant", cell: (r) => r.client.name, hideOnMobile: true },
            { key: "period", header: "Periode", cell: (r) => r.period, hideOnMobile: true },
            { key: "status", header: "Status", cell: (r) => (
              <div className="flex flex-wrap gap-1">
                <Badge tone={REPORT_STATUS[r.status].tone}>{REPORT_STATUS[r.status].label}</Badge>
                {r.missing > 0 && <Badge tone="warning">{r.missing} open</Badge>}
              </div>
            ) },
            { key: "owner", header: "Verantwoordelijk", cell: (r) => r.owner?.name ?? <span className="text-subtle">–</span>, hideOnMobile: true },
            { key: "due", header: "Deadline", cell: (r) => r.dueDate ? <span className={cn(r.late && "font-medium text-danger")}>{r.dueDate.split("-").reverse().join("-")}</span> : <span className="text-subtle">–</span>, hideOnMobile: true },
          ]} />
      </Card>
    </>
  );
}
