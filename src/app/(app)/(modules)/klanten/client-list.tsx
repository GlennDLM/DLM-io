"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Building2, ChevronLeft, ChevronRight, Download, Plus, Upload } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FilterBar, SearchInput } from "@/components/ui/controls";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { CLIENT_HEALTH, CLIENT_HEALTH_KEYS, CLIENT_STATUS, CLIENT_STATUS_KEYS, formatClientNumber, type ClientHealthKey, type ClientStatusKey } from "@/lib/clients";
import { formatRelative } from "@/lib/format";
import type { ClientFilters } from "@/server/clients";
import { ClientFormModal, type StaffOption } from "./client-form";
import { ImportDialog } from "./import-dialog";

export type ClientRow = {
  id: string; number: number; name: string; city: string | null; industry: string | null; status: ClientStatusKey; health: ClientHealthKey | null;
  tags: string[]; accountManager: { name: string; avatar: string | null } | null; primaryContact: string | null; lastContactAt: string | null;
};

const PARAM: Record<keyof ClientFilters, string> = { q: "q", status: "status", health: "gezondheid", am: "accountmanager", tag: "tag" };

function FilterSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}
        className={`h-8 rounded-md border bg-surface pl-2.5 pr-7 text-[13px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring ${value ? "border-accent/40 text-accent" : "border-border text-muted"}`}>
        <option value="">{label}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export function ClientList({ rows, total, allCount, page, pageSize, filters, tags, staff, meId, canCreate, canAssign, canExport, openNew = false }: {
  rows: ClientRow[]; total: number; allCount: number; page: number; pageSize: number; filters: ClientFilters; tags: string[];
  staff: StaffOption[]; meId: string; canCreate: boolean; canAssign: boolean; canExport: boolean; openNew?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, start] = useTransition();
  const [q, setQ] = useState(filters.q ?? "");
  const [adding, setAdding] = useState(openNew);
  const [importing, setImporting] = useState(false);
  const [formKey, setFormKey] = useState(0);

  const go = (patch: Partial<Record<keyof ClientFilters | "pagina", string>>) => {
    // Altijd vanaf de actuele URL rekenen: snel achter elkaar filteren mag geen oude waarden terugzetten.
    const next = new URLSearchParams(window.location.search);
    for (const [k, v] of Object.entries(patch)) {
      const name = k === "pagina" ? "pagina" : PARAM[k as keyof ClientFilters];
      if (v) next.set(name, v); else next.delete(name);
    }
    if (!("pagina" in patch)) next.delete("pagina");
    start(() => router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };

  // Zoeken met kleine vertraging, zodat niet bij iedere toets een verzoek gaat.
  useEffect(() => {
    if ((new URLSearchParams(window.location.search).get("q") ?? "") === q) return;
    const t = setTimeout(() => go({ q }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const active = Object.values(filters).some(Boolean);
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const exportHref = `/klanten/export${params.size ? `?${params}` : ""}`;

  return (
    <>
      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <FilterBar>
          <SearchInput placeholder="Zoek klant, KvK of contactpersoon…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-80" aria-label="Klanten zoeken" />
          <FilterSelect label="Status" value={filters.status ?? ""} onChange={(v) => go({ status: v })} options={CLIENT_STATUS_KEYS.map((k) => ({ value: k, label: CLIENT_STATUS[k].label }))} />
          <FilterSelect label="Gezondheid" value={filters.health ?? ""} onChange={(v) => go({ health: v })}
            options={[...CLIENT_HEALTH_KEYS.map((k) => ({ value: k, label: CLIENT_HEALTH[k].label })), { value: "geen", label: "Nog geen score" }]} />
          <FilterSelect label="Accountmanager" value={filters.am ?? ""} onChange={(v) => go({ am: v })}
            options={[{ value: "mij", label: "Mijn klanten" }, { value: "geen", label: "Zonder accountmanager" }, ...staff.filter((s) => s.value !== meId)]} />
          {tags.length > 0 && <FilterSelect label="Tag" value={filters.tag ?? ""} onChange={(v) => go({ tag: v })} options={tags.map((t) => ({ value: t, label: t }))} />}
          {active && <Button variant="ghost" size="sm" onClick={() => { setQ(""); start(() => router.replace(pathname, { scroll: false })); }}>Filters wissen</Button>}
        </FilterBar>
        <div className="flex shrink-0 gap-2">
          {canExport && allCount > 0 && <a href={exportHref} className={buttonClasses("secondary", "sm")} download><Download className="size-4" />Exporteren</a>}
          {canCreate && <Button variant="secondary" size="sm" onClick={() => setImporting(true)}><Upload className="size-4" />Importeren</Button>}
          {canCreate && <Button size="sm" onClick={() => { setFormKey((k) => k + 1); setAdding(true); }}><Plus className="size-4" />Nieuwe klant</Button>}
        </div>
      </div>

      <Card>
        <DataTable rows={rows} rowKey={(r) => r.id} caption="Klanten"
          empty={allCount === 0
            ? <EmptyState icon={Building2} title="Nog geen klanten" description={canCreate ? "Maak de eerste klant aan of importeer je bestaande klantenlijst (CSV)." : "Er zijn nog geen klanten aan je toegewezen."}
                action={canCreate ? <div className="flex gap-2"><Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4" />Nieuwe klant</Button><Button size="sm" variant="secondary" onClick={() => setImporting(true)}><Upload className="size-4" />Importeren</Button></div> : undefined} />
            : <EmptyState icon={Building2} title="Geen klanten gevonden" description="Pas je zoekopdracht of filters aan." />}
          columns={[
            { key: "name", header: "Klant", cell: (r) => (
              <Link href={`/klanten/${r.id}`} className="group block min-w-0">
                <span className="block font-medium text-text group-hover:text-accent">{r.name}</span>
                <span className="block text-xs text-muted">{formatClientNumber(r.number)}{r.city ? ` · ${r.city}` : ""}{r.industry ? ` · ${r.industry}` : ""}</span>
              </Link>
            ) },
            { key: "status", header: "Status", cell: (r) => <Badge tone={CLIENT_STATUS[r.status].tone}>{CLIENT_STATUS[r.status].label}</Badge> },
            { key: "health", header: "Gezondheid", hideOnMobile: true, cell: (r) => r.health ? <Badge dot tone={CLIENT_HEALTH[r.health].tone}>{CLIENT_HEALTH[r.health].label}</Badge> : <span className="text-subtle">–</span> },
            { key: "am", header: "Accountmanager", hideOnMobile: true, cell: (r) => r.accountManager
              ? <span className="inline-flex items-center gap-2"><Avatar name={r.accountManager.name} src={r.accountManager.avatar} size="sm" /><span className="whitespace-nowrap">{r.accountManager.name}</span></span>
              : <span className="text-subtle">–</span> },
            { key: "contact", header: "Contactpersoon", hideOnMobile: true, className: "text-muted", cell: (r) => r.primaryContact ?? <span className="text-subtle">–</span> },
            { key: "last", header: "Laatste contact", hideOnMobile: true, className: "whitespace-nowrap text-muted", cell: (r) => r.lastContactAt ? formatRelative(r.lastContactAt) : <span className="text-subtle">–</span> },
            { key: "tags", header: "Tags", hideOnMobile: true, cell: (r) => <span className="flex flex-wrap gap-1">{r.tags.slice(0, 3).map((t) => <Badge key={t}>{t}</Badge>)}{r.tags.length > 3 && <span className="text-xs text-muted">+{r.tags.length - 3}</span>}</span> },
          ]} />
        {total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-2.5 text-[13px] text-muted">
            <span className="tabular">{total === allCount ? `${total} ${total === 1 ? "klant" : "klanten"}` : `${total} van ${allCount} klanten`}</span>
            {pages > 1 && (
              <span className="flex items-center gap-1">
                <Button variant="ghost" size="sm" disabled={page <= 1} onClick={() => go({ pagina: String(page - 1) })} aria-label="Vorige pagina"><ChevronLeft className="size-4" /></Button>
                <span className="tabular">Pagina {page} van {pages}</span>
                <Button variant="ghost" size="sm" disabled={page >= pages} onClick={() => go({ pagina: String(page + 1) })} aria-label="Volgende pagina"><ChevronRight className="size-4" /></Button>
              </span>
            )}
          </div>
        )}
      </Card>

      {canCreate && <ClientFormModal key={formKey} open={adding} onClose={() => setAdding(false)} staff={staff} canAssign={canAssign} meId={meId} onSaved={(id) => router.push(`/klanten/${id}`)} />}
      {canCreate && <ImportDialog open={importing} onClose={() => setImporting(false)} />}
    </>
  );
}
