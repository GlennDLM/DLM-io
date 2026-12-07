"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Hand, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/controls";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Modal } from "@/components/ui/modal";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import { formatTaskNumber, splitMentions } from "@/lib/tasks";
import Link from "next/link";
import type { ActionResult } from "@/lib/action-result";
import type { TaskFormOptions } from "@/server/tasks";
import { addChecklist, addTaskDependency, removeTaskDependency, deleteTask, postComment, removeChecklist, removeComment, saveWatchers, takeTask, toggleChecklist } from "../actions";
import { TaskFormModal, type TaskValues } from "../task-ui";

function useRun() {
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const run = (fn: () => Promise<ActionResult>, after?: () => void, quiet = false) => start(async () => {
    const r = await fn();
    if (!quiet || !r.ok) toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { after?.(); router.refresh(); }
  });
  return { pending, run };
}

export function TaskActions({ values, options, canEdit, canDelete, canTake, parentId, title }: {
  values: TaskValues; options: TaskFormOptions; canEdit: boolean; canDelete: boolean; canTake: boolean; parentId: string | null; title: string;
}) {
  const [editing, setEditing] = useState(false);
  const [k, setK] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  const { pending, run } = useRun();
  return (
    <div className="flex gap-2">
      {canDelete && <Button variant="ghost" size="sm" onClick={() => setConfirm(true)} aria-label="Taak verwijderen"><Trash2 className="size-4" /></Button>}
      {canTake && <Button variant="secondary" size="sm" loading={pending} onClick={() => run(() => takeTask(values.id))}><Hand className="size-4" />Oppakken</Button>}
      {canEdit && <Button size="sm" onClick={() => { setK((x) => x + 1); setEditing(true); }}><Pencil className="size-4" />Bewerken</Button>}
      {canEdit && <TaskFormModal key={k} open={editing} onClose={() => setEditing(false)} values={values} options={options} onSaved={() => router.refresh()} />}
      <ConfirmDialog open={confirm} title={`“${title}” verwijderen?`} confirmLabel="Naar prullenbak" loading={pending}
        description="De taak (en eventuele subtaken) verdwijnt uit alle overzichten en is te herstellen via de prullenbak."
        onCancel={() => setConfirm(false)} onConfirm={() => run(() => deleteTask(values.id), () => router.push(parentId ? `/taken/${parentId}` : "/taken"))} />
    </div>
  );
}

// ───────────────────────── Checklist ─────────────────────────

export function Checklist({ taskId, canEdit, items: initial }: { taskId: string; canEdit: boolean; items: { id: string; text: string; done: boolean }[] }) {
  const [text, setText] = useState("");
  const [items, setItems] = useState(initial);
  useEffect(() => setItems(initial), [initial]);
  const { pending, run } = useRun();
  const done = items.filter((i) => i.done).length;
  if (!canEdit && !items.length) return null;
  return (
    <Card>
      <CardHeader title="Checklist" description={items.length ? `${done} van ${items.length} gedaan` : "Losse stappen om af te vinken."} />
      {items.length > 0 && (
        <div className="px-5"><div className="h-1.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round((done / items.length) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Voortgang checklist"><div className="h-full bg-success transition-all" style={{ width: `${(done / items.length) * 100}%` }} /></div></div>
      )}
      <ul className="px-3 py-2" aria-label="Checklist">
        {items.map((i) => (
          <li key={i.id} className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-surface-2/60">
            <input type="checkbox" checked={i.done} disabled={!canEdit} aria-label={i.text}
              onChange={() => { setItems((list) => list.map((x) => (x.id === i.id ? { ...x, done: !x.done } : x))); run(() => toggleChecklist(taskId, i.id), undefined, true); }}
              className="size-4 rounded border-border-strong accent-[var(--accent)]" />
            <span className={cn("flex-1 text-[13.5px]", i.done && "text-muted line-through")}>{i.text}</span>
            {canEdit && <button type="button" onClick={() => run(() => removeChecklist(taskId, i.id), undefined, true)} className="rounded p-1 text-subtle opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label={`${i.text} verwijderen`}><X className="size-3.5" /></button>}
          </li>
        ))}
      </ul>
      {canEdit && (
        <form className="flex gap-2 px-5 pb-5" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(() => addChecklist(taskId, text), () => setText(""), true); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Punt toevoegen…" aria-label="Checklistpunt" maxLength={300}
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface px-3 text-sm placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring" />
          <Button type="submit" size="sm" variant="secondary" disabled={!text.trim()} loading={pending}><Plus className="size-4" />Toevoegen</Button>
        </form>
      )}
    </Card>
  );
}

// ───────────────────────── Betrokkenen ─────────────────────────

export function Watchers({ taskId, canEdit, people, watchers }: { taskId: string; canEdit: boolean; people: { value: string; label: string }[]; watchers: { id: string; name: string; avatar: string | null }[] }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string[]>(watchers.map((w) => w.id));
  const { pending, run } = useRun();
  return (
    <Card>
      <CardHeader title="Betrokkenen" description="Krijgen meldingen bij reacties en statuswijzigingen."
        actions={canEdit ? <Button variant="ghost" size="sm" onClick={() => { setSel(watchers.map((w) => w.id)); setOpen(true); }}>Wijzigen</Button> : undefined} />
      <div className="px-5 pb-5">
        {watchers.length ? (
          <ul className="space-y-2" aria-label="Betrokkenen">{watchers.map((w) => <li key={w.id} className="flex items-center gap-2 text-[13.5px]"><Avatar name={w.name} src={w.avatar} size="sm" />{w.name}</li>)}</ul>
        ) : <p className="flex items-center gap-2 text-[13px] text-muted"><Users className="size-4" />Nog niemand. Noem iemand met @ in een reactie of voeg collega&apos;s toe.</p>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Betrokkenen"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Annuleren</Button><Button loading={pending} onClick={() => run(() => saveWatchers(taskId, sel), () => setOpen(false))}>Opslaan</Button></>}>
        <div className="grid max-h-80 gap-1.5 overflow-y-auto sm:grid-cols-2">
          {people.map((p) => <Checkbox key={p.value} label={p.label} checked={sel.includes(p.value)} onChange={(e) => setSel((s) => (e.target.checked ? [...s, p.value] : s.filter((x) => x !== p.value)))} />)}
        </div>
      </Modal>
    </Card>
  );
}

// ───────────────────────── Reacties met @vermeldingen ─────────────────────────

type Comment = { id: string; body: string; createdAt: string; author: { id: string; name: string; avatar: string | null } | null };

export function Comments({ taskId, meId, canDeleteAny, people, comments }: { taskId: string; meId: string; canDeleteAny: boolean; people: { id: string; name: string }[]; comments: Comment[] }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState("");
  const [query, setQuery] = useState<{ start: number; term: string } | null>(null);
  const [idx, setIdx] = useState(0);
  const { pending, run } = useRun();
  const post = useFormAction(postComment, { onSuccess: () => setText("") });
  const names = people.map((p) => p.name);
  const matches = query ? people.filter((p) => p.name.toLowerCase().split(" ").some((part) => part.startsWith(query.term.toLowerCase())) || p.name.toLowerCase().startsWith(query.term.toLowerCase())).slice(0, 6) : [];

  const onChange = (v: string, caret: number) => {
    setText(v);
    const before = v.slice(0, caret);
    const m = /(^|\s)@([\p{L}\p{N}]*(?: [\p{L}\p{N}]*)?)$/u.exec(before);
    if (m) { setQuery({ start: caret - m[2].length - 1, term: m[2] }); setIdx(0); } else setQuery(null);
  };
  const pick = (name: string) => {
    if (!query) return;
    const caret = ref.current?.selectionStart ?? text.length;
    const next = `${text.slice(0, query.start)}@${name} ${text.slice(caret)}`;
    setText(next); setQuery(null);
    requestAnimationFrame(() => { const pos = query.start + name.length + 2; ref.current?.focus(); ref.current?.setSelectionRange(pos, pos); });
  };

  return (
    <Card>
      <CardHeader title="Reacties" description="Intern: nooit zichtbaar voor klanten. Typ @ om een collega te noemen." />
      {comments.length > 0 && (
        <ul className="space-y-4 px-5 pb-4" aria-label="Reacties">
          {comments.map((c) => (
            <li key={c.id} className="group flex gap-3">
              <Avatar name={c.author?.name ?? "?"} src={c.author?.avatar} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px]"><span className="font-medium">{c.author?.name ?? "Onbekend"}</span> <span className="text-xs text-muted">{formatRelative(c.createdAt)}</span></p>
                <p className="mt-0.5 whitespace-pre-line break-words text-[13.5px]">
                  {splitMentions(c.body, names).map((part, i) => part.mention ? <span key={i} className="rounded bg-accent-soft px-1 font-medium text-accent">{part.text}</span> : <span key={i}>{part.text}</span>)}
                </p>
              </div>
              {(c.author?.id === meId || canDeleteAny) && (
                <button type="button" disabled={pending} onClick={() => run(() => removeComment(taskId, c.id))} className="self-start rounded p-1 text-subtle opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label="Reactie verwijderen"><Trash2 className="size-3.5" /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={post.onSubmit} noValidate className="relative border-t border-border p-4">
        <input type="hidden" name="taskId" value={taskId} />
        <textarea ref={ref} name="body" value={text} rows={3} aria-label="Reactie" placeholder="Schrijf een reactie… (@ om iemand te noemen)" maxLength={5000}
          onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
          onKeyDown={(e) => {
            if (query && matches.length) {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => (i + 1) % matches.length); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => (i - 1 + matches.length) % matches.length); }
              else if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(matches[idx].name); }
              else if (e.key === "Escape") setQuery(null);
            } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); }
          }}
          className={cn("w-full rounded-md border bg-surface px-3 py-2 text-sm placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", post.fieldError("body") ? "border-danger" : "border-border")} />
        {post.fieldError("body") && <p className="mt-1 text-xs text-danger">{post.fieldError("body")}</p>}
        {query && matches.length > 0 && (
          <ul role="listbox" aria-label="Collega noemen" className="absolute left-4 top-[calc(100%-3.25rem)] z-10 w-64 rounded-md border border-border bg-surface p-1 shadow-lg">
            {matches.map((p, i) => (
              <li key={p.id} role="option" aria-selected={i === idx}>
                <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(p.name); }} className={cn("w-full rounded px-2.5 py-1.5 text-left text-[13px]", i === idx ? "bg-surface-2" : "hover:bg-surface-2")}>{p.name}</button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <span className="text-xs text-subtle">Ctrl + Enter om te plaatsen</span>
          <Button type="submit" size="sm" loading={post.pending} disabled={!text.trim()}>Plaatsen</Button>
        </div>
      </form>
    </Card>
  );
}

// ───────────────────────── Afhankelijkheden ─────────────────────────

type Dep = { id: string; number: number; title: string; done: boolean };

/** "Wacht op": deze taak kan pas worden afgerond als die taken af zijn. */
export function Dependencies({ taskId, canEdit, waitsOn, blocks, subtasks = [] }: { taskId: string; canEdit: boolean; waitsOn: Dep[]; blocks: Dep[]; subtasks?: Dep[] }) {
  const [ref, setRef] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useRun();
  const toast = useToast();
  const router = useRouter();
  const [adding, start] = useTransition();
  if (!canEdit && !waitsOn.length && !blocks.length && !subtasks.some((d) => !d.done)) return null;
  const item = (d: Dep, remove?: () => void) => (
    <li key={d.id} className="group flex items-center gap-2 text-[13.5px]">
      <span className={cn("size-2 shrink-0 rounded-full", d.done ? "bg-success" : "bg-warning")} aria-label={d.done ? "af" : "nog open"} />
      <Link href={`/taken/${d.id}`} className={cn("min-w-0 flex-1 truncate hover:text-accent", d.done && "text-muted line-through")}><span className="tabular text-muted">{formatTaskNumber(d.number)}</span> {d.title}</Link>
      {remove && <button type="button" disabled={pending} onClick={remove} className="rounded p-1 text-subtle opacity-0 hover:text-danger group-hover:opacity-100 focus:opacity-100" aria-label={`Wacht niet meer op ${d.title}`}><X className="size-3.5" /></button>}
    </li>
  );
  const openSubs = subtasks.filter((d) => !d.done);
  const open = waitsOn.filter((d) => !d.done).length + openSubs.length;
  return (
    <Card>
      <CardHeader title="Afhankelijkheden" description={open ? `Wacht nog op ${open} ${open === 1 ? "taak" : "taken"}; afronden kan pas als die af zijn.` : "Taken die eerst af moeten."} />
      <div className="space-y-3 px-5 pb-5">
        {(waitsOn.length > 0 || openSubs.length > 0) && (
          <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">Wacht op</p>
            <ul className="space-y-1.5" aria-label="Wacht op">
              {waitsOn.map((d) => item(d, canEdit ? () => run(() => removeTaskDependency(taskId, d.id)) : undefined))}
              {openSubs.map((d) => item({ ...d, title: `${d.title} (subtaak)` }))}
            </ul>
          </div>
        )}
        {blocks.length > 0 && <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">Houdt tegen</p><ul className="space-y-1.5" aria-label="Houdt tegen">{blocks.map((d) => item(d))}</ul></div>}
        {canEdit && (
          <form className="flex gap-2" onSubmit={(e) => {
            e.preventDefault();
            if (!ref.trim()) return;
            start(async () => {
              const r = await addTaskDependency(taskId, ref);
              if (!r.ok) { setError(r.fieldErrors?.dependsOn ?? r.message); return; }
              setError(null); setRef(""); toast(r.message, "success"); router.refresh();
            });
          }}>
            <div className="min-w-0 flex-1">
              <input value={ref} onChange={(e) => setRef(e.target.value)} placeholder="Taaknummer, bijv. T-0012" aria-label="Wacht op taak" aria-invalid={!!error}
                className={cn("h-9 w-full rounded-md border bg-surface px-3 text-sm placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring", error ? "border-danger" : "border-border")} />
              {error && <p className="mt-1 text-xs text-danger">{error}</p>}
            </div>
            <Button type="submit" size="sm" variant="secondary" loading={adding} disabled={!ref.trim()}>Toevoegen</Button>
          </form>
        )}
      </div>
    </Card>
  );
}
