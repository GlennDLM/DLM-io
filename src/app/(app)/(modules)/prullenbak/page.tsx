import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { HOSTING_KIND } from "@/lib/hosting";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { POLICY } from "@/server/auth/policy";
import { TrashTable } from "./trash-table";

export const metadata = { title: "Prullenbak" };

export default async function TrashPage() {
  const me = await requirePagePermission("prullenbak.bekijken");
  const [tools, clients, tasks, projects, leads, quotes, services, contracts, onboardings, transfers, reports, websites, hosting] = await Promise.all([
    db.externalTool.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.client.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.task.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.project.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.lead.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.quote.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.service.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, deletedAt: true } }),
    db.contract.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.onboarding.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.transfer.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true, files: { select: { name: true }, take: 1 } } }),
    db.report.findMany({ where: { deletedAt: { not: null } }, select: { id: true, title: true, deletedAt: true } }),
    db.clientWebsite.findMany({ where: { deletedAt: { not: null } }, select: { id: true, url: true, deletedAt: true } }),
    db.hostingAsset.findMany({ where: { deletedAt: { not: null } }, select: { id: true, name: true, kind: true, deletedAt: true } }),
  ]);
  const ms = POLICY.trashRetentionDays * 86_400_000;
  const items = [
    ...tools.map((t) => ({ ...t, kind: "tool" as const, type: "Tool" })),
    ...clients.map((c) => ({ ...c, kind: "client" as const, type: "Klant" })),
    ...tasks.map((t) => ({ id: t.id, name: t.title, deletedAt: t.deletedAt, kind: "task" as const, type: "Taak" })),
    ...projects.map((p) => ({ ...p, kind: "project" as const, type: "Project" })),
    ...leads.map((l) => ({ id: l.id, name: l.title, deletedAt: l.deletedAt, kind: "lead" as const, type: "Lead" })),
    ...quotes.map((q) => ({ id: q.id, name: q.title, deletedAt: q.deletedAt, kind: "quote" as const, type: "Offerte" })),
    ...services.map((x) => ({ ...x, kind: "service" as const, type: "Dienst" })),
    ...contracts.map((c) => ({ id: c.id, name: c.title, deletedAt: c.deletedAt, kind: "contract" as const, type: "Contract" })),
    ...onboardings.map((o) => ({ id: o.id, name: o.title, deletedAt: o.deletedAt, kind: "onboarding" as const, type: "Onboarding" })),
    ...transfers.map((t) => ({ id: t.id, name: t.title || t.files[0]?.name || "Transfer", deletedAt: t.deletedAt, kind: "transfer" as const, type: "Transfer" })),
    ...reports.map((r) => ({ id: r.id, name: r.title, deletedAt: r.deletedAt, kind: "report" as const, type: "Rapportage" })),
    ...websites.map((w) => ({ id: w.id, name: w.url.replace(/^https?:\/\//, ""), deletedAt: w.deletedAt, kind: "website" as const, type: "Website" })),
    ...hosting.map((h) => ({ id: h.id, name: h.name, deletedAt: h.deletedAt, kind: "hosting" as const, type: HOSTING_KIND[h.kind].label })),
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
