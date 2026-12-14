import Link from "next/link";
import { CalendarClock, PiggyBank, Server, Upload } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";
import { HOSTING_KIND, HOSTING_KIND_KEYS, HOSTING_STATUS, HOSTING_STATUS_KEYS } from "@/lib/hosting";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { hostingDashboard, hostingFormOptions, listAssets } from "@/server/hosting";
import { NewAssetButton } from "./asset-form";
import { HostingFilters } from "./hosting-filters";
import { CheckBadge, Money, RenewalCell } from "./hosting-ui";

export const metadata = { title: "Hosting & domeinen" };

export default async function HostingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("hosting.bekijken");
  const sp = await searchParams;
  const [dash, rows, options] = await Promise.all([
    hostingDashboard(me),
    listAssets(me, { q: sp.q, kind: sp.soort, status: sp.status, provider: sp.leverancier, clientId: sp.klant, mine: sp.mijn === "1", signal: sp.signaal }),
    hostingFormOptions(me),
  ]);
  const canCreate = can(me, "hosting.aanmaken");
  const stats = [
    { label: "Lopende posten", value: String(dash.counts.active), href: "?" },
    { label: "Domeinen", value: String(dash.counts.domains), href: "?soort=DOMAIN" },
    { label: "Verlenging binnenkort", value: String(dash.counts.renewSoon), href: "?signaal=verlenging", warn: dash.counts.renewSoon > 0 },
    { label: "Verlopen, actie nodig", value: String(dash.counts.overdue), href: "?signaal=verlenging", danger: dash.counts.overdue > 0 },
    { label: "SSL/bereikbaarheid", value: String(dash.counts.problems), href: "?signaal=controle", danger: dash.counts.problems > 0 },
    { label: "Omzet per maand", value: formatCents(dash.monthlyPrice, { rounded: true }), href: dash.finance ? "/werkplekken/hosting/klanten" : "?" },
    ...(dash.monthlyCost !== null ? [{ label: "Marge per maand", value: formatCents(dash.monthlyPrice - dash.monthlyCost, { rounded: true }), href: "/werkplekken/hosting/klanten" }] : []),
  ];
  const filtered = !!(sp.q || sp.soort || sp.status || sp.leverancier || sp.klant || sp.mijn || sp.signaal);

  return (
    <>
      <PageHeader title="Hosting & domeinen" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Hosting & domeinen" }]}
        description="Hosting, domeinen, e-mail en licenties per klant: verlengingen, SSL, bereikbaarheid, kosten en marge. Zonder inloggegevens."
        actions={<div className="flex flex-wrap gap-2">
          <Link href="/werkplekken/hosting/verlengingen" className={buttonClasses("secondary", "sm")}><CalendarClock className="size-4" />Verlengingen</Link>
          {dash.finance && <Link href="/werkplekken/hosting/klanten" className={buttonClasses("secondary", "sm")}><PiggyBank className="size-4" />Per klant</Link>}
          {canCreate && <Link href="/werkplekken/hosting/importeren" className={buttonClasses("secondary", "sm")}><Upload className="size-4" />Importeren</Link>}
          {canCreate && <NewAssetButton options={options} openInitially={sp.nieuw === "1"} defaults={{ clientId: sp.voorKlant ?? null, websiteId: sp.website ?? null }} />}
        </div>} />
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-xl border border-border bg-surface p-4 transition-colors hover:border-border-strong">
            <p className="text-xs text-muted">{s.label}</p>
            <p className={cn("mt-1 text-xl font-semibold tabular", "danger" in s && s.danger && "text-danger", "warn" in s && s.warn && "text-warning")}>{s.value}</p>
          </Link>
        ))}
      </div>
      <HostingFilters kind={sp.soort ?? ""} status={sp.status ?? ""} q={sp.q ?? ""} provider={sp.leverancier ?? ""} client={sp.klant ?? ""} mine={sp.mijn === "1"} signal={sp.signaal ?? ""}
        kinds={HOSTING_KIND_KEYS.map((k) => ({ value: k, label: HOSTING_KIND[k].plural }))}
        statuses={[...HOSTING_STATUS_KEYS.map((k) => ({ value: k, label: HOSTING_STATUS[k].label })), { value: "alle", label: "Alle (ook beëindigd)" }]}
        providers={options.providers.map((p) => ({ value: p, label: p }))}
        clients={[{ value: "intern", label: "Intern (geen klant)" }, ...options.clients.map((c) => ({ value: c.id, label: c.name }))]} />
      <Card>
        <DataTable caption="Hosting en domeinen" rows={rows} rowKey={(r) => r.id}
          empty={<EmptyState icon={Server} title={filtered ? "Niets gevonden" : "Nog geen hosting of domeinen"} description={filtered ? "Pas de filters aan." : canCreate ? "Voeg een domein of hostingpakket toe, of importeer een CSV-bestand." : "Er staat nog niets in de inventaris."} />}
          columns={[
            { key: "name", header: "Naam", cell: (r) => (
              <Link href={`/werkplekken/hosting/${r.id}`} className="block min-w-0">
                <span className="block font-medium hover:text-accent">{r.name}</span>
                <span className="block text-xs text-muted">{[HOSTING_KIND[r.kind].label, r.provider, r.plan].filter(Boolean).join(" · ")}</span>
              </Link>
            ) },
            { key: "client", header: "Klant", cell: (r) => r.client ? <Link href={`/klanten/${r.client.id}`} className="hover:text-accent">{r.client.name}</Link> : <span className="text-muted">Intern</span>, hideOnMobile: true },
            { key: "renewal", header: "Verlenging", cell: (r) => <RenewalCell r={r} /> },
            { key: "price", header: "Verkoop", cell: (r) => <Money cents={r.priceCents} interval={r.interval} />, hideOnMobile: true },
            ...(dash.finance ? [{ key: "cost", header: "Inkoop", cell: (r: (typeof rows)[number]) => <Money cents={r.costCents} interval={r.interval} muted />, hideOnMobile: true }] : []),
            { key: "check", header: "Controle", cell: (r) => <CheckBadge state={r.checkState} />, hideOnMobile: true },
            { key: "status", header: "Status", cell: (r) => r.status === "ACTIVE" ? <span className="text-muted">Actief</span> : <Badge tone={HOSTING_STATUS[r.status].tone}>{HOSTING_STATUS[r.status].label}</Badge>, hideOnMobile: true },
          ]} />
      </Card>
    </>
  );
}
