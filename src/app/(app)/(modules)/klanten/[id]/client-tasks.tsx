"use client";

import { useState } from "react";
import { ListChecks } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { isClosed } from "@/lib/tasks";
import type { TaskFormOptions, TaskRowData } from "@/server/tasks";
import { NewTaskButton, QuickAdd, TaskRow } from "../../taken/task-ui";

/** Tabblad Taken op de klantkaart: open en afgeronde taken bij deze klant. */
export function ClientTasks({ clientId, tasks, today, options }: { clientId: string; tasks: TaskRowData[]; today: string; options: TaskFormOptions | null }) {
  const [showClosed, setShowClosed] = useState(false);
  const open = tasks.filter((t) => !isClosed(t.status));
  const closed = tasks.filter((t) => isClosed(t.status));
  const list = showClosed ? [...open, ...closed] : open;
  return (
    <Card>
      <CardHeader title="Taken bij deze klant" description={`${open.length} open${closed.length ? `, ${closed.length} afgesloten` : ""}`}
        actions={options ? <NewTaskButton options={options} defaults={{ clientId, kind: "CLIENT" }} stay /> : undefined} />
      {options && <div className="px-4 pb-3"><QuickAdd clientId={clientId} placeholder="Snel een taak voor deze klant…" /></div>}
      {list.length === 0 ? (
        <EmptyState icon={ListChecks} title="Geen open taken" description="Taken die aan deze klant gekoppeld zijn, verschijnen hier." />
      ) : (
        <ul className="divide-y divide-border border-t border-border" aria-label="Taken bij deze klant">{list.map((t) => <TaskRow key={t.id} t={t} today={today} showClient={false} />)}</ul>
      )}
      {closed.length > 0 && (
        <button type="button" onClick={() => setShowClosed((s) => !s)} className="w-full border-t border-border px-4 py-2.5 text-left text-[13px] text-accent hover:underline">
          {showClosed ? "Afgesloten taken verbergen" : `Toon ${closed.length} afgesloten ${closed.length === 1 ? "taak" : "taken"}`}
        </button>
      )}
    </Card>
  );
}
