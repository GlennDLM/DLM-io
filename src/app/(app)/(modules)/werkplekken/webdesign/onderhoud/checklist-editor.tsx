"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { saveChecklistAction } from "../actions";

export function ChecklistEditor({ items, canEdit }: { items: string[]; canEdit: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [list, setList] = useState(items);
  const [pending, setPending] = useState(false);
  if (!canEdit) return <ol className="list-decimal space-y-1 px-5 pb-5 pl-10 text-[13px]" aria-label="Checklist">{items.map((i) => <li key={i}>{i}</li>)}</ol>;
  const move = (i: number, d: number) => setList((l) => { const n = [...l]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  return (
    <form className="space-y-2 px-5 pb-5" aria-label="Checklist bewerken" onSubmit={async (e) => {
      e.preventDefault();
      setPending(true);
      const res = await saveChecklistAction(list.map((s) => s.trim()).filter(Boolean));
      setPending(false);
      toast(res.message, res.ok ? "success" : "error");
      if (res.ok) router.refresh();
    }}>
      {list.map((it, i) => (
        <div key={i} className="flex items-center gap-1">
          <input aria-label={`Controlepunt ${i + 1}`} value={it} maxLength={200} onChange={(e) => setList((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface px-2 text-[13px]" />
          <button type="button" aria-label={`Punt ${i + 1} omhoog`} disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 text-muted hover:bg-surface-2 disabled:opacity-30"><ArrowUp className="size-3.5" /></button>
          <button type="button" aria-label={`Punt ${i + 1} omlaag`} disabled={i === list.length - 1} onClick={() => move(i, 1)} className="rounded p-1 text-muted hover:bg-surface-2 disabled:opacity-30"><ArrowDown className="size-3.5" /></button>
          <button type="button" aria-label={`Punt ${i + 1} verwijderen`} onClick={() => setList((l) => l.filter((_, j) => j !== i))} className="rounded p-1 text-muted hover:bg-surface-2"><Trash2 className="size-3.5" /></button>
        </div>
      ))}
      <div className="flex justify-between gap-2 pt-1">
        <Button type="button" size="sm" variant="ghost" disabled={list.length >= 40} onClick={() => setList((l) => [...l, ""])}><Plus className="size-3.5" />Punt toevoegen</Button>
        <Button type="submit" size="sm" loading={pending}>Opslaan</Button>
      </div>
    </form>
  );
}
