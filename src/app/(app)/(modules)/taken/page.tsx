import { ListChecks } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { db } from "@/lib/db";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { scopeFor } from "@/server/clients";
import { TASK_ORDER, TASK_ROW_INCLUDE, taskFilterWhere, taskFiltersFromParams, taskFormOptions, taskScopeWhere, toTaskRow } from "@/server/tasks";
import { TaskFilterBar } from "./task-filters";
import { NewTaskButton, TaskRow } from "./task-ui";
import { Board } from "./board";

export const metadata = { title: "Taken" };

export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePagePermission("taken.bekijken");
  const sp = await searchParams;
  const filters = taskFiltersFromParams(sp);
  const board = sp.bord === "1";
  const scope = (await taskScopeWhere(me, "taken.bekijken"))!;
  // Op het bord ook afgeronde taken van de afgelopen 14 dagen tonen.
  const statusFilter = board && (!filters.status || filters.status === "open") ? { ...filters, status: "alle" } : filters;
  const where = { AND: [...taskFilterWhere(me.id, statusFilter), scope, ...(board ? [{ OR: [{ status: { notIn: ["DONE", "CANCELLED"] as ("DONE" | "CANCELLED")[] } }, { completedAt: { gte: new Date(Date.now() - 14 * 86_400_000) } }] }, { status: { not: "CANCELLED" as const } }] : [])] };
  const [tasks, options, total] = await Promise.all([
    db.task.findMany({ where, include: TASK_ROW_INCLUDE, orderBy: board ? [{ sortOrder: "asc" }] : TASK_ORDER, take: 500 }),
    taskFormOptions(me),
    db.task.count({ where }),
  ]);
  const today = isoDay(todayAmsterdam());
  const rows = tasks.map(toTaskRow);
  const canCreate = can(me, "taken.aanmaken");

  return (
    <>
      <PageHeader title="Taken" breadcrumbs={[{ label: "Mijn werk", href: "/mijn-werk" }, { label: "Taken" }]}
        description="Alle werkzaamheden: persoonlijk, per klant en voor het team."
        actions={canCreate ? <NewTaskButton options={options} openInitially={sp.nieuw === "1"} /> : undefined} />
      <TaskFilterBar filters={filters} board={board} people={options.people} clients={options.clients} projects={options.projects.map((p) => ({ value: p.value, label: p.label }))} meId={me.id}
        wide={!!scopeFor(me, "taken.bekijken") && scopeFor(me, "taken.bekijken") !== "eigen" && scopeFor(me, "taken.bekijken") !== "toegewezen"} />
      {board ? (
        <Board tasks={rows} today={today} canApprove={options.canApprove} canCreate={canCreate} />
      ) : (
        <Card>
          {rows.length === 0 ? (
            <EmptyState icon={ListChecks} title="Geen taken gevonden" description={filters.view === "mijn" ? "Je hebt geen open taken. Lekker bezig!" : "Pas de weergave of filters aan."} />
          ) : (
            <ul className="divide-y divide-border" aria-label="Taken">
              {rows.map((t) => <TaskRow key={t.id} t={t} today={today} />)}
            </ul>
          )}
          {total > rows.length && <p className="border-t border-border px-4 py-2.5 text-[13px] text-muted">De eerste {rows.length} van {total} taken. Verfijn je filters.</p>}
        </Card>
      )}
    </>
  );
}
