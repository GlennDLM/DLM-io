import { PageHeader } from "@/components/ui/page-header";
import Link from "next/link";
import { Card, CardHeader } from "@/components/ui/card";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { canFinance, websiteHosting } from "@/server/hosting";
import { HostingList } from "../../hosting/hosting-list";
import { findWebsiteFor, maintenanceChecklist, websiteDetail, websiteFormOptions } from "@/server/websites";
import { domainOf } from "@/lib/websites";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import { WebsiteCard } from "./website-card";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("webdesign.bekijken");
  const w = await findWebsiteFor(me, (await params).id, "webdesign.bekijken", "page");
  return { title: domainOf(w.url) };
}

export default async function WebsitePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("webdesign.bekijken");
  const { id } = await params;
  const [w, options, checklist] = await Promise.all([websiteDetail(me, id), websiteFormOptions(me), maintenanceChecklist()]);
  const hostingRows = can(me, "hosting.bekijken") ? await websiteHosting(me, id) : null;
  const hosting = hostingRows ? (
    <Card>
      <CardHeader title="Hosting & domeinen"
        actions={can(me, "hosting.aanmaken") ? <Link href={`/werkplekken/hosting?nieuw=1&voorKlant=${w.client.id}&website=${w.id}`} className="text-[13px] text-accent hover:underline">Toevoegen</Link> : undefined} />
      {hostingRows.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen hosting of domein gekoppeld.</p> : <HostingList rows={hostingRows} finance={canFinance(me)} label="Hosting en domeinen van deze website" />}
    </Card>
  ) : null;
  return (
    <>
      <PageHeader title={w.domain} breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Webdesign", href: "/werkplekken/webdesign" }, { label: w.domain }]}
        description={<>{w.client.name}{w.label ? ` · ${w.label}` : ""}{w.platform ? ` · ${w.platform}` : ""}</>} />
      <WebsiteCard key={w.id} w={w} options={options} checklist={checklist.items} today={isoDay(todayAmsterdam())} hosting={hosting} />
    </>
  );
}
