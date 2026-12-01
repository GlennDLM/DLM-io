import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { POLICY } from "@/server/auth/policy";
import { TrashTable } from "./trash-table";

export const metadata = { title: "Prullenbak" };

export default async function TrashPage() {
  const me = await requirePagePermission("prullenbak.bekijken");
  const tools = await db.externalTool.findMany({ where: { deletedAt: { not: null } }, orderBy: { deletedAt: "desc" } });
  const ms = POLICY.trashRetentionDays * 86_400_000;
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Prullenbak" }]} />
      <SettingsNav user={me} active="prullenbak" />
      <Card>
        <CardHeader title="Prullenbak" description={`Verwijderde items zijn te herstellen. Definitief verwijderen kan pas na ${POLICY.trashRetentionDays} dagen en alleen met een apart recht.`} />
        <TrashTable canRestore={can(me, "prullenbak.herstellen")} canPurge={can(me, "definitief_verwijderen.verwijderen")}
          rows={tools.map((t) => ({ id: t.id, name: t.name, type: "Tool", deletedAt: t.deletedAt!.toISOString(), purgeFrom: new Date(t.deletedAt!.getTime() + ms).toISOString(), purgeable: Date.now() - t.deletedAt!.getTime() >= ms }))} />
      </Card>
    </>
  );
}
