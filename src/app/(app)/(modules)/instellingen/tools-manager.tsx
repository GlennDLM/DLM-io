"use client";

import { useState, useTransition } from "react";
import { Pencil, Plus, Trash2, Wrench, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useFormAction } from "@/components/ui/use-form-action";
import { TOOL_ICON_OPTIONS, iconFor } from "@/lib/icons";
import { removeTool, saveTool } from "./actions";

export type ToolRow = { id: string; name: string; url: string; description: string | null; icon: string; sortOrder: number; isActive: boolean };

function ToolForm({ tool, onDone }: { tool?: ToolRow; onDone: () => void }) {
  const { onSubmit, pending, fieldError: err } = useFormAction(saveTool, { onSuccess: onDone });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 rounded-lg border border-border bg-surface-2/40 p-4 sm:grid-cols-2">
      {tool && <input type="hidden" name="id" value={tool.id} />}
      <TextField name="name" label="Naam" required defaultValue={tool?.name} error={err("name")} placeholder="QR-generator" />
      <TextField name="url" type="url" label="Link" required defaultValue={tool?.url} error={err("url")} placeholder="https://qr.deleomedia.nl" />
      <TextField name="description" label="Omschrijving" defaultValue={tool?.description ?? ""} error={err("description")} containerClassName="sm:col-span-2" />
      <SelectField name="icon" label="Icoon" defaultValue={tool?.icon ?? "wrench"} options={TOOL_ICON_OPTIONS.map((o) => ({ value: o.key, label: o.label }))} error={err("icon")} />
      <TextField name="sortOrder" type="number" min={0} label="Volgorde" defaultValue={tool?.sortOrder ?? 0} error={err("sortOrder")} hint="Laagste nummer staat bovenaan" />
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="isActive" defaultChecked={tool?.isActive ?? true} className="size-4 accent-[var(--accent)]" />
        Tonen in het menu
      </label>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button variant="secondary" onClick={onDone} disabled={pending}>Annuleren</Button>
        <Button type="submit" loading={pending}>{tool ? "Wijzigingen opslaan" : "Tool toevoegen"}</Button>
      </div>
    </form>
  );
}

export function ToolsManager({ tools, canCreate, canEdit, canDelete }: { tools: ToolRow[]; canCreate: boolean; canEdit: boolean; canDelete: boolean }) {
  const [editing, setEditing] = useState<ToolRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<ToolRow | null>(null);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();

  const confirmDelete = () => {
    if (!deleting) return;
    startTransition(async () => {
      const res = await removeTool(deleting.id);
      toast(res.message, res.ok ? "success" : "error");
      setDeleting(null);
    });
  };

  return (
    <div className="space-y-4">
      {editing ? (
        <ToolForm key={editing === "new" ? "new" : editing.id} tool={editing === "new" ? undefined : editing} onDone={() => setEditing(null)} />
      ) : (
        canCreate && <div className="flex justify-end"><Button size="sm" onClick={() => setEditing("new")}><Plus className="size-4" />Tool toevoegen</Button></div>
      )}
      <div className="-mx-5">
        <DataTable rows={tools} rowKey={(t) => t.id} caption="Externe tools"
          empty={<EmptyState icon={Wrench} title="Nog geen tools" description="Voeg externe hulpmiddelen toe, zoals de QR-generator of een transfertool. Ze verschijnen in het menu onder Tools." />}
          columns={[
            { key: "name", header: "Tool", cell: (t) => {
              const Icon = iconFor(t.icon);
              return <span className="flex items-start gap-2.5"><Icon className="mt-0.5 size-4 shrink-0 text-muted" /><span><span className="block font-medium">{t.name}</span>{t.description && <span className="block text-xs text-muted">{t.description}</span>}</span></span>;
            } },
            { key: "url", header: "Link", hideOnMobile: true, cell: (t) => (
              <a href={t.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent hover:underline">{new URL(t.url).host}<ExternalLink className="size-3" /></a>
            ) },
            { key: "status", header: "Status", cell: (t) => t.isActive ? <Badge tone="success" dot>Zichtbaar</Badge> : <Badge>Verborgen</Badge> },
            { key: "actions", header: "", align: "right", cell: (t) => (
              <span className="inline-flex gap-1">
                {canEdit && <Button variant="ghost" size="sm" onClick={() => setEditing(t)} aria-label={`${t.name} bewerken`}><Pencil className="size-3.5" /></Button>}
                {canDelete && <Button variant="ghost" size="sm" onClick={() => setDeleting(t)} aria-label={`${t.name} verwijderen`}><Trash2 className="size-3.5" /></Button>}
              </span>
            ) },
          ]} />
      </div>
      <ConfirmDialog open={!!deleting} title="Tool verwijderen?" confirmLabel="Verwijderen" loading={isPending}
        description={<>“{deleting?.name}” verdwijnt uit het menu. De registratie blijft bewaard en kan worden hersteld.</>}
        onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
    </div>
  );
}
