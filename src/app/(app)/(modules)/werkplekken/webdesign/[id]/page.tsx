import { PageHeader } from "@/components/ui/page-header";
import { requirePagePermission } from "@/server/auth/current-user";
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
  return (
    <>
      <PageHeader title={w.domain} breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Webdesign", href: "/werkplekken/webdesign" }, { label: w.domain }]}
        description={<>{w.client.name}{w.label ? ` · ${w.label}` : ""}{w.platform ? ` · ${w.platform}` : ""}</>} />
      <WebsiteCard key={w.id} w={w} options={options} checklist={checklist.items} today={isoDay(todayAmsterdam())} />
    </>
  );
}
