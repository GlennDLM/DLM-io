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
  const [tools, clients, tasks, projects] = await Promise.all([
    db.externalTool.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.client.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.task.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.project.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
  ]);
  const ms = POLICY.trashRetentionDays * 86_400_000;
  const items = [
    ...tools.map((t) => ({ ...t, kind: "tool" as const, type: "Tool" })),
    ...clients.map((c) => ({ ...c, kind: "client" as const, type: "Klant" })),
    ...tasks.map((t) => ({ id: t.id, name: t.title, deletedAt: t.deletedAt, kind: "task" as const, type: "Taak" })),
    ...projects.map((p) => ({ ...p, kind: "project" as const, type: "Project" })),
  ].sort((a, b) => b.deletedAt!.getTime() - a.deletedAt!.getTime());
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Prullenbak" }]} />
      <SettingsNav user={me} active="prullenbak" />
      <Card>
        <CardHeader title="Prullenbak" description={`Verwijderde items zijn te herstellen. Definitief verwijderen kan pas na ${POLICY.trashRetentionDays} dagen en alleen met een apart recht.`} />
        <TrashTable canRestore={can(me, "prullenbak.herstellen")} canPurge={can(me, "definitief_verwijderen.verwijderen")}
          rows={items.map((t) => ({ id: t.id, kind: t.kind, name: t.name, type: t.type, deletedAt: t.deletedAt!.toISOString(), purgeFrom: new Date(t.deletedAt!.getTime() + ms).toISOString(), purgeable: Date.now() - t.deletedAt!.getTime() >= ms }))} />
      </Card>
    </>
  );
}
