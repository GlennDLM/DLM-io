"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CheckSquare, ListTree, MessageSquare, Repeat } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { BOARD_COLUMNS, TASK_STATUS, between, formatTaskNumber, isClosed, type TaskStatusKey } from "@/lib/tasks";
import type { TaskRowData } from "@/server/tasks";
import { changeStatus } from "./actions";
import { DueLabel, PriorityBadge, StatusSelect } from "./task-ui";

/**
 * Kanbanbord. Slepen met de muis verplaatst een kaart (status én volgorde);
 * met toetsenbord of op mobiel gebruik je de statuskeuze op de kaart.
 */
export function Board({ tasks, today, canApprove }: { tasks: TaskRowData[]; today: string; canApprove: boolean; canCreate: boolean }) {
  const [items, setItems] = useState(tasks);
  const [dragId, setDragIdState] = useState<string | null>(null);
  // Ref naast state: de DOM van de gesleepte kaart mag niet tijdens "dragstart" veranderen (Chrome breekt het slepen dan af).
  const dragRef = useRef<string | null>(null);
  const setDragId = (id: string | null) => { dragRef.current = id; if (id) setTimeout(() => setDragIdState(id), 0); else setDragIdState(null); };
  const [over, setOver] = useState<{ status: TaskStatusKey; beforeId: string | null } | null>(null);
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  useEffect(() => setItems(tasks), [tasks]);

  const column = (s: TaskStatusKey) => items.filter((t) => t.status === s).sort((a, b) => a.sortOrder - b.sortOrder);

  const drop = (status: TaskStatusKey, beforeId: string | null) => {
    const id = dragRef.current;
    setDragId(null); setOver(null);
    if (!id || id === beforeId) return;
    const task = items.find((t) => t.id === id)!;
    if (status === "APPROVED" && task.status !== "APPROVED" && !canApprove) { toast("Alleen wie mag goedkeuren kan een taak op “Goedgekeurd” zetten.", "error"); return; }
    const col = column(status).filter((t) => t.id !== id);
    const idx = beforeId ? col.findIndex((t) => t.id === beforeId) : col.length;
    const sortOrder = between(idx > 0 ? col[idx - 1].sortOrder : null, idx < col.length ? col[idx].sortOrder : null);
    const previous = items;
    setItems((list) => list.map((t) => (t.id === id ? { ...t, status, sortOrder } : t)));
    start(async () => {
      const r = await changeStatus(id, status, sortOrder);
      if (!r.ok) { setItems(previous); toast(r.message, "error"); return; }
      if (task.status !== status) toast(r.message, "success");
      router.refresh();
    });
  };

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0" role="region" aria-label="Takenbord">
      <div className="flex min-w-max gap-3">
        {BOARD_COLUMNS.map((s) => {
          const list = column(s);
          return (
            <section key={s} aria-label={TASK_STATUS[s].label}
              onDragOver={(e) => { if (dragRef.current) { e.preventDefault(); if (!over || over.status !== s) setOver({ status: s, beforeId: null }); } }}
              onDrop={(e) => { e.preventDefault(); drop(s, over?.status === s ? over.beforeId : null); }}
              className={cn("flex w-[272px] shrink-0 flex-col rounded-lg border bg-surface-2/50 transition-colors", over?.status === s ? "border-accent/50 bg-accent-soft/40" : "border-border")}>
              <header className="flex items-center justify-between px-3 pb-2 pt-3">
                <h2 className="text-[13px] font-semibold">{TASK_STATUS[s].label}</h2>
                <span className="tabular rounded-full bg-surface px-2 text-xs text-muted">{list.length}</span>
              </header>
              <ul className="flex min-h-16 flex-1 flex-col gap-2 px-2 pb-2">
                {list.map((t) => (
                  <li key={t.id} draggable onDragStart={(e) => { setDragId(t.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", t.id); }}
                    onDragEnd={() => { setDragId(null); setOver(null); }}
                    onDragOver={(e) => { if (dragRef.current && dragRef.current !== t.id) { e.preventDefault(); e.stopPropagation(); setOver({ status: s, beforeId: t.id }); } }}
                    onDrop={(e) => { e.preventDefault(); e.stopPropagation(); drop(s, t.id); }}
                    className={cn("cursor-grab rounded-md border border-border bg-surface p-3 shadow-sm active:cursor-grabbing",
                      dragId === t.id && "opacity-50", over?.beforeId === t.id && "ring-2 ring-accent/50")}>
                    <Link href={`/taken/${t.id}`} className={cn("block text-[13.5px] font-medium leading-snug hover:text-accent", isClosed(t.status) && "text-muted line-through")}>{t.title}</Link>
                    {t.client && <p className="mt-0.5 truncate text-xs text-muted">{t.client.name}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                      <span className="tabular">{formatTaskNumber(t.number)}</span>
                      <DueLabel due={t.dueDate} today={today} closed={isClosed(t.status)} />
                      {t.recurrence !== "NONE" && <Repeat className="size-3.5" aria-label="terugkerend" />}
                      {t.subtasks.total > 0 && <span className="inline-flex items-center gap-1"><ListTree className="size-3.5" aria-hidden />{t.subtasks.done}/{t.subtasks.total}</span>}
                      {t.checklist.total > 0 && <span className="inline-flex items-center gap-1"><CheckSquare className="size-3.5" aria-hidden />{t.checklist.done}/{t.checklist.total}</span>}
                      {t.comments > 0 && <span className="inline-flex items-center gap-1"><MessageSquare className="size-3.5" aria-hidden />{t.comments}</span>}
                    </div>
                    <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5"><PriorityBadge priority={t.priority} /></span>
                      <span className="flex items-center gap-1.5">
                        <StatusSelect id={t.id} status={t.status} canApprove={canApprove} className="w-[8.5rem] truncate" />
                        {t.assignee ? <span title={t.assignee.name}><Avatar name={t.assignee.name} src={t.assignee.avatar} size="sm" /></span> : <span className="text-[11px] text-subtle">Niemand</span>}
                      </span>
                    </div>
                  </li>
                ))}
                {list.length === 0 && <li className="rounded-md border border-dashed border-border px-3 py-4 text-center text-xs text-subtle">Sleep een taak hierheen</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
