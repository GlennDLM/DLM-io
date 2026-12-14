import Link from "next/link";
import { Globe, ImageIcon, Wrench } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { WEBSITE_STATUS, WEBSITE_STATUS_KEYS } from "@/lib/websites";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listWebsites, webdesignDashboard, websiteFormOptions } from "@/server/websites";
import { ProgressBar } from "../../projecten/project-ui";
import { WebsiteFilters } from "./website-filters";
import { NewWebsiteButton } from "./website-form";
import { MaintenanceCell } from "./webdesign-ui";

export const metadata = { title: "Webdesign" };

export default async function WebdesignPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("webdesign.bekijken");
  const sp = await searchParams;
  const [dash, rows, options] = await Promise.all([
    webdesignDashboard(me),
    listWebsites(me, { q: sp.q, status: sp.status, platform: sp.platform, clientId: sp.klant, mine: sp.mijn === "1", maintenance: sp.onderhoud }),
    websiteFormOptions(me),
  ]);
  const canCreate = can(me, "webdesign.aanmaken");
  const stats = [
    { label: "In aanbouw", value: dash.counts.building, href: "?status=bouw" },
    { label: "Ter review", value: dash.counts.review, href: "?status=REVIEW" },
    { label: "Live", value: dash.counts.live, href: "?status=LIVE" },
    { label: "Onderhoud te laat", value: dash.counts.maintenanceLate, href: "/werkplekken/webdesign/onderhoud", danger: true },
    { label: "Onderhoud deze week", value: dash.counts.maintenanceSoon, href: "/werkplekken/webdesign/onderhoud" },
  ];

  return (
    <>
      <PageHeader title="Webdesign" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Webdesign" }]}
        description="Alle websites: van briefing en sitemap tot livegang en periodiek onderhoud."
        actions={<div className="flex flex-wrap gap-2">
          <Link href="/werkplekken/webdesign/portfolio" className={buttonClasses("secondary", "sm")}><ImageIcon className="size-4" />Portfolio</Link>
          <Link href="/werkplekken/webdesign/onderhoud" className={buttonClasses("secondary", "sm")}><Wrench className="size-4" />Onderhoud</Link>
          {canCreate && <NewWebsiteButton options={options} defaultClientId={sp.voorKlant} openInitially={sp.nieuw === "1"} />}
        </div>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
            <p className="text-xs text-muted">{s.label}</p>
            <p className={cn("mt-1 text-2xl font-semibold tabular", s.danger && s.value > 0 && "text-danger")}>{s.value}</p>
          </Link>
        ))}
      </div>

      {dash.building.length > 0 && !sp.status && !sp.q && (
        <Card className="mb-5">
          <CardHeader title="In aanbouw" description="Voortgang volgens de sitemap (pagina's per status)." />
          <ul className="grid gap-3 px-5 pb-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Websites in aanbouw">
            {dash.building.map((r) => (
              <li key={r.id}>
                <Link href={`/werkplekken/webdesign/${r.id}`} className="block rounded-lg border border-border p-3 hover:border-border-strong">
                  <div className="flex items-start justify-between gap-2">
                    <span className="min-w-0"><span className="block truncate font-medium">{r.domain}</span><span className="block truncate text-xs text-muted">{r.client.name}{r.lead ? ` · ${r.lead.name}` : ""}</span></span>
                    <Badge tone={WEBSITE_STATUS[r.status].tone}>{WEBSITE_STATUS[r.status].label}</Badge>
                  </div>
                  <div className="mt-3">
                    {r.progress === null ? <p className="text-xs text-subtle">Nog geen sitemap</p> : (
                      <>
                        <div className="mb-1 flex justify-between text-xs text-muted"><span>{r.pagesDone} van {r.pages} pagina&apos;s klaar</span><span className="tabular">{r.progress}%</span></div>
                        <ProgressBar value={r.progress} label={`Voortgang ${r.domain}`} tone={r.progress === 100 ? "success" : "accent"} />
                      </>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <WebsiteFilters status={sp.status ?? ""} q={sp.q ?? ""} platform={sp.platform ?? ""} client={sp.klant ?? ""} mine={sp.mijn === "1"}
        clients={options.clients.map((c) => ({ value: c.id, label: c.name }))} platforms={options.usedPlatforms.map((p) => ({ value: p, label: p }))}
        statuses={WEBSITE_STATUS_KEYS.map((k) => ({ value: k, label: WEBSITE_STATUS[k].label }))} />
      <Card>
        <DataTable caption="Websites" rows={rows} rowKey={(r) => r.id}
          empty={<EmptyState icon={Globe} title="Geen websites gevonden" description={canCreate ? "Voeg een website toe, of pas de filters aan. Websites op de klantkaart verschijnen hier automatisch." : "Pas de filters aan."} />}
          columns={[
            { key: "site", header: "Website", cell: (r) => (
              <Link href={`/werkplekken/webdesign/${r.id}`} className="block min-w-0">
                <span className="block font-medium hover:text-accent">{r.domain}</span>
                <span className="block text-xs text-muted">{r.label ?? r.client.name}{r.platform ? ` · ${r.platform}` : ""}</span>
              </Link>
            ) },
            { key: "client", header: "Klant", cell: (r) => <Link href={`/klanten/${r.client.id}`} className="hover:text-accent">{r.client.name}</Link>, hideOnMobile: true },
            { key: "status", header: "Status", cell: (r) => <Badge tone={WEBSITE_STATUS[r.status].tone}>{WEBSITE_STATUS[r.status].label}</Badge> },
            { key: "progress", header: "Sitemap", cell: (r) => r.progress === null ? <span className="text-subtle">–</span> : <span className="tabular">{r.pagesDone}/{r.pages}</span>, hideOnMobile: true },
            { key: "lead", header: "Verantwoordelijk", cell: (r) => r.lead?.name ?? <span className="text-subtle">–</span>, hideOnMobile: true },
            { key: "maint", header: "Volgend onderhoud", cell: (r) => <MaintenanceCell r={r} />, hideOnMobile: true },
          ]} />
      </Card>
    </>
  );
}
