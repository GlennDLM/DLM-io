import Link from "next/link";
import { FolderKanban, LayoutTemplate } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { db } from "@/lib/db";
import { cn } from "@/lib/cn";
import { PROJECT_CLOSED, PROJECT_STATUS, PROJECT_STATUS_KEYS, deadlineState, formatProjectNumber, projectProgress, type ProjectStatusKey } from "@/lib/projects";
import { describeDue, todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { avatarUrl } from "@/server/team";
import { canManageTemplates, canSeeBudget, projectFormOptions, projectScopeWhere } from "@/server/projects";
import { ProjectFilters } from "./project-filters";
import { NewProjectButton, ProgressBar } from "./project-ui";
import type { Prisma } from "@prisma/client";

export const metadata = { title: "Projecten" };

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("projecten.bekijken");
  const sp = await searchParams;
  const scope = (await projectScopeWhere(me, "projecten.bekijken"))!;
  const view = sp.weergave ?? "lopend";
  const and: Prisma.ProjectWhereInput[] = [{ deletedAt: null }, scope];
  if (view === "mijn") and.push({ OR: [{ leadId: me.id }, { members: { some: { userId: me.id } } }], status: { notIn: PROJECT_CLOSED } });
  else if (view === "lopend") and.push({ status: { notIn: PROJECT_CLOSED } });
  else if (view === "afgesloten") and.push({ status: { in: PROJECT_CLOSED } });
  if (sp.status && (PROJECT_STATUS_KEYS as string[]).includes(sp.status)) and.push({ status: sp.status as ProjectStatusKey });
  if (sp.klant) and.push({ clientId: sp.klant });
  if (sp.leider) and.push({ leadId: sp.leider });
  const q = sp.q?.trim().slice(0, 120);
  if (q) {
    const m = /^\s*p-?\s*0*(\d{1,7})\s*$/i.exec(q);
    and.push({ OR: [{ name: { contains: q, mode: "insensitive" } }, { client: { name: { contains: q, mode: "insensitive" } } }, { projectType: { contains: q, mode: "insensitive" } }, ...(m ? [{ number: Number(m[1]) }] : [])] });
  }
  const [projects, options] = await Promise.all([
    db.project.findMany({
      where: { AND: and }, orderBy: [{ deadline: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], take: 200,
      include: {
        client: { select: { id: true, name: true } }, lead: { select: { id: true, name: true, avatarUpdatedAt: true } },
        phases: { orderBy: { sortOrder: "asc" }, select: { name: true, status: true } },
        tasks: { where: { deletedAt: null, parentId: null }, select: { status: true } },
        members: { include: { disciplines: { include: { discipline: { select: { id: true, name: true, domain: true } } } } } },
      },
    }),
    projectFormOptions(me),
  ]);
  const today = todayAmsterdam();
  const canCreate = can(me, "projecten.aanmaken");

  return (
    <>
      <PageHeader title="Projecten" breadcrumbs={[{ label: "Projecten" }]} description="Alle klant- en interne projecten, met fases, voortgang en team."
        actions={<div className="flex gap-2">
          {canManageTemplates(me) && <Link href="/projecten/templates" className={buttonClasses("secondary", "sm")}><LayoutTemplate className="size-4" />Templates</Link>}
          {canCreate && <NewProjectButton options={options} openInitially={sp.nieuw === "1"} defaults={sp.voorKlant ? { clientId: sp.voorKlant } : undefined} showBudget={canSeeBudget(me)} />}
        </div>} />
      <ProjectFilters view={view} q={q ?? ""} status={sp.status ?? ""} client={sp.klant ?? ""} lead={sp.leider ?? ""} clients={options.clients} people={options.people} />
      {projects.length === 0 ? (
        <Card><EmptyState icon={FolderKanban} title={view === "mijn" ? "Je zit nog in geen enkel project" : "Geen projecten gevonden"}
          description={canCreate ? "Start een project vanuit een template: de fases en standaardtaken staan dan meteen klaar." : "Pas de weergave of filters aan."} /></Card>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3" aria-label="Projecten">
          {projects.map((p) => {
            const progress = projectProgress(p.tasks, p.phases);
            const closed = PROJECT_CLOSED.includes(p.status);
            const state = deadlineState(p.deadline, today, progress, closed);
            const current = p.phases.find((x) => x.status === "ACTIVE") ?? p.phases.find((x) => x.status === "TODO");
            const disciplines = [...new Map(p.members.flatMap((m) => m.disciplines.map((d) => [d.discipline.id, d.discipline] as const))).values()];
            return (
              <li key={p.id}>
                <Card className="flex h-full flex-col p-4 transition-colors hover:border-border-strong">
                  <div className="flex items-start justify-between gap-3">
                    <Link href={`/projecten/${p.id}`} className="min-w-0">
                      <span className="block font-medium text-text hover:text-accent">{p.name}</span>
                      <span className="block truncate text-xs text-muted">{formatProjectNumber(p.number)}{p.client ? ` · ${p.client.name}` : " · Intern"}{p.projectType ? ` · ${p.projectType}` : ""}</span>
                    </Link>
                    <Badge tone={PROJECT_STATUS[p.status].tone}>{PROJECT_STATUS[p.status].label}</Badge>
                  </div>
                  <div className="mt-4">
                    <div className="mb-1 flex justify-between text-xs text-muted"><span>{current ? `Fase: ${current.name}` : p.phases.length ? "Alle fases afgerond" : "Geen fases"}</span><span className="tabular">{progress}%</span></div>
                    <ProgressBar value={progress} label={`Voortgang ${p.name}`} tone={state === "late" ? "danger" : progress === 100 ? "success" : "accent"} />
                  </div>
                  {disciplines.length > 0 && <div className="mt-3 flex flex-wrap gap-1">{disciplines.slice(0, 4).map((d) => <Badge key={d.id} tone={(d.domain as "social" | "web" | "content" | null) ?? "neutral"}>{d.name}</Badge>)}</div>}
                  <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs">
                    {p.lead ? <span className="inline-flex items-center gap-1.5 text-muted"><Avatar name={p.lead.name} src={avatarUrl(p.lead)} size="sm" />{p.lead.name}</span> : <span className="text-subtle">Geen projectleider</span>}
                    {p.deadline && <span className={cn("whitespace-nowrap", state === "late" ? "font-medium text-danger" : state === "soon" ? "font-medium text-warning" : "text-muted")}>Deadline {describeDue(p.deadline, today)}</span>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
