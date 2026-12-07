"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CheckCheck, CircleCheck, X } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { TextAreaField } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { formatHM } from "@/lib/hours";
import { reviewTime } from "../actions";

type Group = { user: { id: string; name: string; avatar: string | null }; entries: { id: string; date: string; minutes: number; description: string; billable: boolean; context: string }[] };
const fmt = (s: string) => new Intl.DateTimeFormat("nl-NL", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${s}T00:00:00Z`));

export function ApprovalList({ groups }: { groups: Group[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [rejecting, setRejecting] = useState<string[] | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const toggle = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const decide = (ids: string[], decision: "APPROVED" | "REJECTED", reason = "") => start(async () => {
    const r = await reviewTime(ids, decision, reason);
    if (!r.ok) { if (decision === "REJECTED") setError(r.fieldErrors?.note ?? r.message); else toast(r.message, "error"); return; }
    toast(r.message, "success"); setSelected(new Set()); setRejecting(null); setNote(""); setError(null); router.refresh();
  });

  if (!groups.length) return <Card><EmptyState icon={CircleCheck} title="Alles is beoordeeld" description="Er wachten geen uren op goedkeuring." /></Card>;
  return (
    <>
      {selected.size > 0 && (
        <div className="sticky top-16 z-10 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/40 bg-accent-soft px-4 py-2 text-[13px]">
          <span>{selected.size} geselecteerd</span>
          <span className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => setRejecting([...selected])}><X className="size-4" />Afkeuren</Button>
            <Button size="sm" loading={pending} onClick={() => decide([...selected], "APPROVED")}><CheckCheck className="size-4" />Goedkeuren</Button>
          </span>
        </div>
      )}
      <div className="space-y-4">
        {groups.map((g) => {
          const total = g.entries.reduce((s, e) => s + e.minutes, 0);
          return (
            <Card key={g.user.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <p className="flex items-center gap-2 text-[14px] font-medium"><Avatar name={g.user.name} src={g.user.avatar} size="sm" />{g.user.name}<span className="text-xs font-normal text-muted">{g.entries.length} registraties · {formatHM(total)}</span></p>
                <Button size="sm" variant="secondary" loading={pending} onClick={() => decide(g.entries.map((e) => e.id), "APPROVED")} aria-label={`Alle uren van ${g.user.name} goedkeuren`}><CheckCheck className="size-4" />Alles goedkeuren</Button>
              </div>
              <ul className="divide-y divide-border border-t border-border" aria-label={`Uren van ${g.user.name}`}>
                {g.entries.map((e) => (
                  <li key={e.id} className="flex items-start gap-3 px-4 py-2.5">
                    <input type="checkbox" checked={selected.has(e.id)} onChange={() => toggle(e.id)} aria-label={`${e.description} selecteren`} className="mt-1 size-4 accent-[var(--accent)]" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px]">{e.description}</p>
                      <p className="text-xs text-muted">{fmt(e.date)} · {e.context}{!e.billable ? " · niet declarabel" : ""}</p>
                    </div>
                    <span className="tabular text-[13.5px] font-medium">{formatHM(e.minutes)}</span>
                    <span className="flex">
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => decide([e.id], "APPROVED")} aria-label={`${e.description} goedkeuren`}><CheckCheck className="size-3.5" /></Button>
                      <Button variant="ghost" size="sm" disabled={pending} onClick={() => setRejecting([e.id])} aria-label={`${e.description} afkeuren`}><X className="size-3.5" /></Button>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      <Modal open={!!rejecting} onClose={() => setRejecting(null)} title={rejecting && rejecting.length > 1 ? `${rejecting.length} registraties afkeuren` : "Registratie afkeuren"}
        description="De medewerker krijgt een melding met de reden en kan de uren aanpassen."
        footer={<><Button variant="secondary" onClick={() => setRejecting(null)}>Annuleren</Button><Button variant="danger" loading={pending} onClick={() => decide(rejecting!, "REJECTED", note)}>Afkeuren</Button></>}>
        <TextAreaField label="Reden" required rows={3} value={note} onChange={(e) => setNote(e.target.value)} error={error ?? undefined} placeholder="Bijv. hoort bij project X, of klopt de tijd?" />
      </Modal>
    </>
  );
}
