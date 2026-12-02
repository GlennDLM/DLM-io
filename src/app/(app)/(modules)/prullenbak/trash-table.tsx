"use client";

import { useState, useTransition } from "react";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { formatDate, formatDateTime } from "@/lib/format";
import { purgeItem, restoreItem, type TrashKind } from "./actions";

export type TrashRow = { id: string; kind: TrashKind; name: string; type: string; deletedAt: string; purgeFrom: string; purgeable: boolean };

export function TrashTable({ rows, canRestore, canPurge }: { rows: TrashRow[]; canRestore: boolean; canPurge: boolean }) {
  const [pending, start] = useTransition();
  const [purging, setPurging] = useState<TrashRow | null>(null);
  const [text, setText] = useState("");
  const toast = useToast();
  return (
    <>
      <DataTable rows={rows} rowKey={(r) => `${r.kind}-${r.id}`} caption="Prullenbak"
        empty={<EmptyState icon={Trash2} title="De prullenbak is leeg" description="Verwijderde items komen hier terecht en zijn te herstellen." />}
        columns={[
          { key: "n", header: "Item", cell: (r) => <span><span className="block font-medium">{r.name}</span><span className="block text-xs text-muted">{r.type}</span></span> },
          { key: "d", header: "Verwijderd", className: "whitespace-nowrap text-muted", cell: (r) => formatDateTime(r.deletedAt) },
          { key: "p", header: "Definitief verwijderbaar vanaf", hideOnMobile: true, className: "whitespace-nowrap text-muted", cell: (r) => formatDate(r.purgeFrom) },
          { key: "a", header: "", align: "right", cell: (r) => (
            <span className="inline-flex gap-1">
              {canRestore && <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { const x = await restoreItem(r.kind, r.id); toast(x.message, x.ok ? "success" : "error"); })}><RotateCcw className="size-3.5" />Herstellen</Button>}
              {canPurge && <Button size="sm" variant="ghost" disabled={!r.purgeable} title={r.purgeable ? "Definitief verwijderen" : "Nog binnen de bewaartermijn"} onClick={() => { setText(""); setPurging(r); }} aria-label={`${r.name} definitief verwijderen`}><Trash2 className="size-3.5" /></Button>}
            </span>
          ) },
        ]} />
      <Modal open={!!purging} onClose={() => setPurging(null)} title="Definitief verwijderen?" description={`“${purging?.name}” wordt permanent verwijderd. Dit kan niet ongedaan worden gemaakt.`}
        footer={<><Button variant="secondary" onClick={() => setPurging(null)}>Annuleren</Button>
          <Button variant="danger" disabled={text !== "VERWIJDEREN"} loading={pending}
            onClick={() => start(async () => { const x = await purgeItem(purging!.kind, purging!.id, text); toast(x.message, x.ok ? "success" : "error"); setPurging(null); })}>Definitief verwijderen</Button></>}>
        <TextField label="Typ VERWIJDEREN om te bevestigen" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
      </Modal>
    </>
  );
}
