"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ArrowRight, CircleCheck, Hourglass, Link2, Trash2, Zap } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { TASK_STATUS, formatTaskNumber, type TaskStatusKey } from "@/lib/tasks";
import { addTaskDependency, removeTaskDependency } from "../../taken/actions";

type T = { id: string; number: number; title: string; status: TaskStatusKey; parentTitle: string | null; outside: boolean; assignee: { id: string; name: string; avatar: string | null } | null };
type Row = { waiter: T; blocker: T; kind: "afhankelijkheid" | "subtaak"; open: boolean };
type Person = { name: string; avatar: string | null; waitsOn: { name: string; avatar: string | null; rows: Row[] }[] };
type Bottleneck = { task: T; direct: number; total: number };

function TaskRef({ t, strong, hideParent }: { t: T; strong?: boolean; hideParent?: boolean }) {
  return (
    <span className="min-w-0">
      <Link href={`/taken/${t.id}`} className={cn("hover:text-accent", strong && "font-medium", ["DONE", "APPROVED", "CANCELLED"].includes(t.status) && "text-muted line-through")}>
        <span className="tabular text-muted">{formatTaskNumber(t.number)}</span> {t.title}
      </Link>
      {t.parentTitle && !hideParent && <span className="block text-xs text-muted">subtaak van {t.parentTitle}</span>}
      {t.outside && <span className="block text-xs text-muted">ander project</span>}
    </span>
  );
}

function Who({ a }: { a: T["assignee"] }) {
  return a ? <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted"><Avatar name={a.name} src={a.avatar} size="sm" />{a.name}</span> : <span className="text-xs text-subtle">Niemand</span>;
}

/**
 * Eén overzicht per project: wie wacht op wie (afhankelijkheden én subtaken),
 * wat het team als eerste moet oppakken, en alle relaties in een tabel.
 */
export function WaitOverview({ rows, people, bottlenecks, blockedCount, tasks, canEdit }: {
  rows: Row[]; people: Person[]; bottlenecks: Bottleneck[]; blockedCount: number; tasks: T[]; canEdit: boolean;
}) {
  const [showDone, setShowDone] = useState(false);
  const [waiter, setWaiter] = useState("");
  const [blocker, setBlocker] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const list = showDone ? rows : rows.filter((r) => r.open);
  const resolved = rows.filter((r) => !r.open).length;
  const openTasks = tasks.filter((t) => !t.outside && !["DONE", "APPROVED", "CANCELLED"].includes(t.status));
  const label = (t: T) => `${formatTaskNumber(t.number)} ${t.title}${t.parentTitle ? ` (subtaak van ${t.parentTitle})` : ""}${t.assignee ? ` – ${t.assignee.name}` : ""}`;

  const add = () => start(async () => {
    const r = await addTaskDependency(waiter, blocker);
    if (!r.ok) { setError(r.fieldErrors?.dependsOn ?? r.message); return; }
    setError(null); setWaiter(""); setBlocker(""); toast(r.message, "success"); router.refresh();
  });

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Card className="flex items-center gap-3 px-4 py-3"><Hourglass className="size-5 text-warning" aria-hidden /><div><dt className="text-xs text-muted">Taken die wachten</dt><dd className="text-2xl font-semibold tabular">{blockedCount}</dd></div></Card>
        <Card className="flex items-center gap-3 px-4 py-3"><Zap className="size-5 text-accent" aria-hidden /><div><dt className="text-xs text-muted">Eerst oppakken</dt><dd className="text-2xl font-semibold tabular">{bottlenecks.length}</dd></div></Card>
        <Card className="flex items-center gap-3 px-4 py-3"><CircleCheck className="size-5 text-success" aria-hidden /><div><dt className="text-xs text-muted">Opgeloste wachtrelaties</dt><dd className="text-2xl font-semibold tabular">{resolved}</dd></div></Card>
      </dl>

      {blockedCount === 0 && (
        <Card><EmptyState icon={CircleCheck} title="Niemand wacht op iemand" description="Er zijn geen open afhankelijkheden of open subtaken die werk tegenhouden." /></Card>
      )}

      {people.length > 0 && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="Per persoon" description="Wie op wie wacht, en voor welke taken." />
            <ul className="divide-y divide-border border-t border-border" aria-label="Per persoon">
              {people.map((p) => (
                <li key={p.name} className="px-5 py-3">
                  {p.waitsOn.map((w) => (
                    <div key={w.name} className="py-1.5">
                      <p className="flex flex-wrap items-center gap-2 text-[13.5px]">
                        <span className="inline-flex items-center gap-1.5 font-medium"><Avatar name={p.name} src={p.avatar} size="sm" />{p.name}</span>
                        <span className="text-muted">wacht op</span>
                        {w.name === p.name ? <span className="font-medium">eigen taken</span> : <span className="inline-flex items-center gap-1.5 font-medium"><Avatar name={w.name} src={w.avatar} size="sm" />{w.name}</span>}
                        <Badge tone="warning">{w.rows.length}</Badge>
                      </p>
                      <ul className="mt-1.5 space-y-1 pl-8 text-[13px]">
                        {w.rows.map((r, i) => (
                          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2">
                            <TaskRef t={r.waiter} hideParent />
                            <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-subtle" aria-label="wacht op" />
                            <span className="min-w-0">{r.kind === "subtaak" && <span className="mr-1 text-xs font-medium text-muted">subtaak:</span>}<TaskRef t={r.blocker} hideParent={r.kind === "subtaak"} /></span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </li>
              ))}
            </ul>
          </Card>
          <Card>
            <CardHeader title="Eerst oppakken" description="Deze taken houden anderen tegen en wachten zelf nergens op. Hiermee kan het team verder." />
            <ul className="divide-y divide-border border-t border-border" aria-label="Eerst oppakken">
              {bottlenecks.map((b) => (
                <li key={b.task.id} className="flex items-start gap-3 px-5 py-3 text-[13.5px]">
                  <div className="min-w-0 flex-1"><TaskRef t={b.task} strong /><p className="mt-0.5 text-xs text-muted">{TASK_STATUS[b.task.status].label}</p></div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <Who a={b.task.assignee} />
                    <span className="text-xs font-medium text-warning">{b.total === 1 ? "1 taak wacht hierop" : `${b.total} taken wachten hierop`}{b.total > b.direct ? ` (${b.direct} direct)` : ""}</span>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader title="Alle wachtrelaties" description="Afhankelijkheden tussen taken en hoofdtaken die op hun subtaken wachten."
          actions={resolved > 0 ? <Button variant="ghost" size="sm" onClick={() => setShowDone((s) => !s)}>{showDone ? "Opgeloste verbergen" : `Toon ${resolved} opgeloste`}</Button> : undefined} />
        {list.length === 0 ? <p className="border-t border-border px-5 py-4 text-sm text-muted">Geen {showDone ? "" : "open "}wachtrelaties.</p> : (
          <div className="overflow-x-auto border-t border-border">
            <table className="w-full text-[13px]">
              <caption className="sr-only">Alle wachtrelaties</caption>
              <thead><tr className="border-b border-border text-left text-[12px] text-muted">
                <th scope="col" className="px-4 py-2 font-medium">Taak</th><th scope="col" className="hidden px-4 py-2 font-medium md:table-cell">Van</th>
                <th scope="col" className="px-4 py-2 font-medium">Wacht op</th><th scope="col" className="hidden px-4 py-2 font-medium md:table-cell">Van</th>
                <th scope="col" className="px-4 py-2 font-medium">Status</th><th scope="col" className="px-2 py-2"><span className="sr-only">Acties</span></th>
              </tr></thead>
              <tbody>
                {list.map((r, i) => (
                  <tr key={i} className={cn("border-b border-border last:border-0 align-top", !r.open && "opacity-60")}>
                    <td className="px-4 py-2.5"><TaskRef t={r.waiter} /></td>
                    <td className="hidden px-4 py-2.5 md:table-cell"><Who a={r.waiter.assignee} /></td>
                    <td className="px-4 py-2.5"><TaskRef t={r.blocker} />{r.kind === "subtaak" && <Badge className="mt-1">subtaak</Badge>}</td>
                    <td className="hidden px-4 py-2.5 md:table-cell"><Who a={r.blocker.assignee} /></td>
                    <td className="px-4 py-2.5">{r.open ? <Badge tone="warning">Wacht</Badge> : <Badge tone="success">Opgelost</Badge>}</td>
                    <td className="px-2 py-2.5 text-right">
                      {canEdit && r.kind === "afhankelijkheid" && (
                        <Button variant="ghost" size="sm" disabled={pending} aria-label={`${r.waiter.title} wacht niet meer op ${r.blocker.title}`}
                          onClick={() => start(async () => { const x = await removeTaskDependency(r.waiter.id, r.blocker.id); toast(x.message, x.ok ? "success" : "error"); if (x.ok) router.refresh(); })}>
                          <Trash2 className="size-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {canEdit && openTasks.length > 1 && (
          <form className="grid gap-2 border-t border-border p-4 lg:grid-cols-[1fr_auto_1fr_auto] lg:items-start" onSubmit={(e) => { e.preventDefault(); if (waiter && blocker) add(); }}>
            <select value={waiter} onChange={(e) => setWaiter(e.target.value)} aria-label="Taak die wacht" className="h-9 min-w-0 rounded-md border border-border bg-surface px-2.5 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">Taak die wacht…</option>
              {openTasks.map((t) => <option key={t.id} value={t.id}>{label(t)}</option>)}
            </select>
            <span className="flex h-9 items-center justify-center text-[13px] text-muted"><Link2 className="mr-1 size-4" aria-hidden />wacht op</span>
            <select value={blocker} onChange={(e) => setBlocker(e.target.value)} aria-label="Wacht op taak" className="h-9 min-w-0 rounded-md border border-border bg-surface px-2.5 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring">
              <option value="">Moet eerst af…</option>
              {openTasks.filter((t) => t.id !== waiter).map((t) => <option key={t.id} value={t.id}>{label(t)}</option>)}
            </select>
            <Button type="submit" size="sm" loading={pending} disabled={!waiter || !blocker}>Toevoegen</Button>
            {error && <p className="text-xs text-danger lg:col-span-4">{error}</p>}
          </form>
        )}
      </Card>
      <p className="text-xs text-subtle">Een taak kan pas worden afgerond als alles waarop hij wacht af is. Dat geldt ook voor een hoofdtaak met open subtaken.</p>
    </div>
  );
}
