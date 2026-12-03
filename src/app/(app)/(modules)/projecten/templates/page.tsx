import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { db } from "@/lib/db";
import { requirePagePermission } from "@/server/auth/current-user";
import { canManageTemplates, phasesToText } from "@/server/projects";
import { TemplateManager } from "./template-manager";

export const metadata = { title: "Projecttemplates" };

export default async function TemplatesPage() {
  const me = await requirePagePermission("projecten.bewerken");
  if (!canManageTemplates(me)) notFound();
  const templates = await db.projectTemplate.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { phases: { orderBy: { sortOrder: "asc" } }, _count: { select: { projects: { where: { deletedAt: null } } } } },
  });
  return (
    <>
      <PageHeader title="Projecttemplates" breadcrumbs={[{ label: "Projecten", href: "/projecten" }, { label: "Templates" }]}
        description="Fases en standaardtaken per projecttype. Wijzigingen gelden voor nieuwe projecten; lopende projecten houden hun eigen fases." />
      <TemplateManager templates={templates.map((t) => ({
        id: t.id, name: t.name, projectType: t.projectType, description: t.description, isActive: t.isActive, projects: t._count.projects,
        phases: t.phases.map((p) => ({ name: p.name, tasks: p.taskTitles.length })), phasesText: phasesToText(t.phases),
      }))} />
    </>
  );
}
