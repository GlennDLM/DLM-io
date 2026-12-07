"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { CalendarClock, FileText } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { formatCents, formatDate } from "@/lib/format";
import { leadCode, weighted } from "@/lib/sales";
import type { LeadRow } from "@/server/sales";
import { moveLeadAction } from "../actions";

type Stage = { id: string; name: string; kind: "OPEN" | "WON" | "LOST" };

export function FollowUp({ date }: { date: string | null }) {
  if (!date) return null;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam" }).format(new Date());
  const late = date < today, now = date === today;
  return <span className={cn("inline-flex items-center gap-1", late ? "text-danger" : now ? "text-warning" : "")}><CalendarClock className="size-3.5" aria-hidden />{now ? "Vandaag opvolgen" : `${late ? "Opvolgen sinds" : "Opvolgen"} ${formatDate(date)}`}</span>;
}

export function PipelineBoard({ leads, stages, canEdit }: { leads: LeadRow[]; stages: Stage[]; canEdit: boolean }) {
  const [items, setItems] = useState(leads);
  const dragRef = useRef<string | null>(null);
  const [dragId, setDragIdState] = useState<string | null>(null);
  const setDragId = (id: string | null) => { dragRef.current = id; if (id) setTimeout(() => setDragIdState(id), 0); else setDragIdState(null); };
  const [over, setOver] = useState<string | null>(null);
  const [lost, setLost] = useState<{ id: string; stageId: string } | null>(null);
  const [reason, setReason] = useState("");
  const [reasonErr, setReasonErr] = useState<string>();
  const [, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  useEffect(() => setItems(leads), [leads]);

  const move = (id: string, stageId: string, lostReason?: string) => {
    const lead = items.find((l) => l.id === id);
    const stage = stages.find((s) => s.id === stageId)!;
    if (!lead || lead.stage.id === stageId) return;
    if (stage.kind === "LOST" && !lostReason) { setLost({ id, stageId }); setReason(""); setReasonErr(undefined); return; }
    const previous = items;
    setItems((list) => list.map((l) => (l.id === id ? { ...l, stage: { id: stage.id, name: stage.name, kind: stage.kind }, closed: stage.kind !== "OPEN" } : l)));
    start(async () => {
      const r = await moveLeadAction(id, stageId, lostReason);
      if (!r.ok) { setItems(previous); toast(r.message, "error"); return; }
      toast(`${lead.title} → ${stage.name}`, "success");
      setLost(null);
      router.refresh();
    });
  };

  return (
    <>
      <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0" role="region" aria-label="Pipeline">
        <div className="flex min-w-max gap-3">
          {stages.map((s) => {
            const list = items.filter((l) => l.stage.id === s.id);
            const value = list.reduce((sum, l) => sum + (l.valueCents ?? 0), 0);
            const w = list.reduce((sum, l) => sum + weighted(l.valueCents, l.probability), 0);
            return (
              <section key={s.id} aria-label={s.name}
                onDragOver={(e) => { if (dragRef.current) { e.preventDefault(); setOver(s.id); } }}
                onDragLeave={() => setOver((o) => (o === s.id ? null : o))}
                onDrop={(e) => { e.preventDefault(); const id = dragRef.current; setDragId(null); setOver(null); if (id) move(id, s.id); }}
                className={cn("flex w-[260px] shrink-0 flex-col rounded-lg border bg-surface-2/50 transition-colors", over === s.id ? "border-accent/50 bg-accent-soft/40" : "border-border",
                  s.kind === "WON" && "bg-success/5", s.kind === "LOST" && "bg-surface-2/30")}>
                <header className="px-3 pb-2 pt-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[13px] font-semibold">{s.name}</h2>
                    <span className="tabular rounded-full bg-surface px-2 text-xs text-muted">{list.length}</span>
                  </div>
                  {value > 0 && <p className="tabular mt-0.5 text-[11.5px] text-muted">{formatCents(value, { rounded: true })}{s.kind === "OPEN" ? ` · gewogen ${formatCents(w, { rounded: true })}` : ""}</p>}
                </header>
                <ul className="flex min-h-16 flex-1 flex-col gap-2 px-2 pb-2">
                  {list.map((l) => (
                    <li key={l.id} draggable={canEdit}
                      onDragStart={(e) => { setDragId(l.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", l.id); }}
                      onDragEnd={() => { setDragId(null); setOver(null); }}
                      className={cn("rounded-md border border-border bg-surface p-3 shadow-sm", canEdit && "cursor-grab active:cursor-grabbing", dragId === l.id && "opacity-50")}>
                      <Link href={`/sales/leads/${l.id}`} className="block text-[13.5px] font-medium leading-snug hover:text-accent">{l.title}</Link>
                      <p className="mt-0.5 truncate text-xs text-muted">{l.client?.name ?? l.companyName ?? l.contactName}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                        <span className="tabular">{leadCode(l.number)}</span>
                        {l.kind === "OPPORTUNITY" && <Badge tone="content">Kans</Badge>}
                        {l.valueCents !== null && <span className="tabular font-medium text-text">{formatCents(l.valueCents, { rounded: true })}</span>}
                        {s.kind === "OPEN" && <span className="tabular">{l.probability}%</span>}
                        {l.quotes > 0 && <span className="inline-flex items-center gap-0.5"><FileText className="size-3.5" aria-label="offertes" />{l.quotes}</span>}
                      </div>
                      {s.kind === "OPEN" && l.followUpAt && <div className="mt-1 text-xs text-muted"><FollowUp date={l.followUpAt} /></div>}
                      <div className="mt-2 flex items-center justify-between gap-2">
                        {l.owner ? <Avatar name={l.owner.name} src={l.owner.avatar} size="sm" /> : <span />}
                        {canEdit && (
                          <select aria-label={`Fase van ${l.title}`} value={l.stage.id} onChange={(e) => move(l.id, e.target.value)}
                            className="h-7 max-w-[150px] rounded-md border border-border bg-surface px-1.5 text-xs">
                            {stages.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                          </select>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      <Modal open={!!lost} onClose={() => setLost(null)} title="Waarom verloren of gestopt?" size="sm"
        footer={<><Button variant="secondary" onClick={() => setLost(null)}>Annuleren</Button>
          <Button onClick={() => { if (!reason.trim()) { setReasonErr("Geef een reden op"); return; } move(lost!.id, lost!.stageId, reason.trim()); }}>Opslaan</Button></>}>
        <TextAreaField label="Reden" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} error={reasonErr} placeholder="Bijv. te duur, kiest voor een andere partij, project uitgesteld" />
      </Modal>
    </>
  );
}
