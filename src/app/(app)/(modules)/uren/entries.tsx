"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Pencil, Plus, Timer, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TIME_STATUS, formatHM, type TimeStatusKey } from "@/lib/hours";
import type { TimeFormOptions } from "@/server/hours";
import { removeTime } from "./actions";
import { TimeFormModal, type TimeValues } from "./time-ui";

type Entry = TimeValues & {
  status: TimeStatusKey; reviewNote: string | null; viaTimer: boolean;
  client: { id: string; name: string } | null; project: { id: string; name: string } | null; task: { id: string; label: string } | null;
};
type Day = { date: string; label: string; isToday: boolean; entries: Entry[] };

/** Registraties per dag met totalen; bewerken/verwijderen zolang niet goedgekeurd. */
export function EntriesByDay({ days, options }: { days: Day[]; options: TimeFormOptions | null }) {
  const [editing, setEditing] = useState<Entry | { date: string } | null>(null);
  const [k, setK] = useState(0);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const open = (x: Entry | { date: string }) => { setK((n) => n + 1); setEditing(x); };
  const entry = editing && "id" in editing ? editing : null;
  return (
    <>
      <div className="space-y-3">
        {days.map((d) => {
          const total = d.entries.reduce((s, e) => s + e.minutes, 0);
          return (
            <Card key={d.date} className={cn(d.isToday && "border-accent/40")}>
              <div className="flex items-center justify-between gap-2 px-4 py-2.5">
                <h3 className="text-[13.5px] font-medium first-letter:uppercase">{d.label}{d.isToday && <span className="ml-2 text-xs font-medium text-accent">Vandaag</span>}</h3>
                <div className="flex items-center gap-2">
                  <span className={cn("tabular text-[13px]", total ? "font-semibold" : "text-subtle")}>{formatHM(total)}</span>
                  {options && <Button variant="ghost" size="sm" onClick={() => open({ date: d.date })} aria-label={`Uren boeken op ${d.label}`}><Plus className="size-4" /></Button>}
                </div>
              </div>
              {d.entries.length > 0 && (
                <ul className="divide-y divide-border border-t border-border" aria-label={`Uren ${d.label}`}>
                  {d.entries.map((e) => (
                    <li key={e.id} className="flex items-start gap-3 px-4 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px]">{e.description}{e.viaTimer && <Timer className="ml-1.5 inline size-3.5 text-subtle" aria-label="via timer" />}</p>
                        <p className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
                          {e.task && <Link href={`/taken/${e.task.id}`} className="hover:text-accent">{e.task.label}</Link>}
                          {e.project && <Link href={`/projecten/${e.project.id}`} className="hover:text-accent">{e.project.name}</Link>}
                          {e.client && <span>{e.client.name}</span>}
                          {!e.client && !e.project && <span>Intern</span>}
                          {e.workType && <span>{e.workType}</span>}
                          {!e.billable && <span>niet declarabel</span>}
                        </p>
                        {e.status === "REJECTED" && e.reviewNote && <p className="mt-1 rounded bg-danger-soft px-2 py-1 text-xs text-danger">Afgekeurd: {e.reviewNote}. Pas aan en sla op om opnieuw in te dienen.</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {e.status !== "APPROVED" && <Badge tone={TIME_STATUS[e.status].tone}>{TIME_STATUS[e.status].label}</Badge>}
                        <span className="tabular w-12 text-right text-[13.5px] font-medium">{formatHM(e.minutes)}</span>
                        {options && e.status !== "APPROVED" && (
                          <span className="flex">
                            <Button variant="ghost" size="sm" onClick={() => open(e)} aria-label={`${e.description} bewerken`}><Pencil className="size-3.5" /></Button>
                            <Button variant="ghost" size="sm" disabled={pending} aria-label={`${e.description} verwijderen`}
                              onClick={() => start(async () => { const r = await removeTime(e.id); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}><Trash2 className="size-3.5" /></Button>
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>
      {options && editing && (
        <TimeFormModal key={k} open onClose={() => setEditing(null)} options={options} values={entry ?? undefined}
          defaults={entry ? undefined : { date: editing.date }} onSaved={() => router.refresh()} />
      )}
    </>
  );
}
