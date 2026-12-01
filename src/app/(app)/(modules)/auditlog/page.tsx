import Link from "next/link";
import { notFound } from "next/navigation";
import { ScrollText } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { cn } from "@/lib/cn";

export const metadata = { title: "Logboek" };
const PAGE = 50;
const SECURITY: Prisma.AuditLogWhereInput = { OR: [{ action: { startsWith: "auth." } }, { action: { startsWith: "security." } }] };

function Changes({ changes }: { changes: unknown }) {
  if (!changes || typeof changes !== "object") return null;
  const entries = Object.entries(changes as Record<string, { van: unknown; naar: unknown }>);
  if (!entries.length) return null;
  const fmt = (v: unknown) => (v === null || v === undefined || v === "" ? "–" : String(v));
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-xs text-accent">{entries.length} wijziging(en)</summary>
      <ul className="mt-1 space-y-0.5 text-xs text-muted">
        {entries.map(([k, v]) => <li key={k}><span className="font-medium text-text">{k}</span>: {fmt(v?.van)} → {fmt(v?.naar)}</li>)}
      </ul>
    </details>
  );
}

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; pagina?: string }> }) {
  const me = await requirePagePermission(["auditlog.bekijken", "beveiligingslog.bekijken"]);
  const sp = await searchParams;
  const canChanges = can(me, "auditlog.bekijken"), canSecurity = can(me, "beveiligingslog.bekijken");
  const tab = sp.tab === "beveiliging" ? "beveiliging" : canChanges ? "wijzigingen" : "beveiliging";
  if ((tab === "beveiliging" && !canSecurity) || (tab === "wijzigingen" && !canChanges)) notFound();
  const page = Math.max(1, parseInt(sp.pagina ?? "1", 10) || 1);
  const q = (sp.q ?? "").trim().slice(0, 100);
  const where: Prisma.AuditLogWhereInput = {
    AND: [
      tab === "beveiliging" ? SECURITY : { NOT: SECURITY },
      q ? { OR: [{ summary: { contains: q, mode: "insensitive" } }, { actorLabel: { contains: q, mode: "insensitive" } }, { action: { contains: q, mode: "insensitive" } }] } : {},
    ],
  };
  const [rows, total] = await Promise.all([
    db.auditLog.findMany({ where, orderBy: { occurredAt: "desc" }, take: PAGE, skip: (page - 1) * PAGE }),
    db.auditLog.count({ where }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PAGE));
  const href = (p: Record<string, string | number>) => `/auditlog?${new URLSearchParams({ tab, ...(q ? { q } : {}), ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])) })}`;

  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Logboek" }]} />
      <SettingsNav user={me} active="auditlog" />
      <Card>
        <div className="flex flex-col gap-3 border-b border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex rounded-md border border-border bg-surface-2/60 p-0.5" role="tablist" aria-label="Logboek">
            {canChanges && <Link role="tab" aria-selected={tab === "wijzigingen"} href="/auditlog?tab=wijzigingen" className={cn("h-7 rounded px-2.5 text-[12.5px] leading-7", tab === "wijzigingen" ? "bg-surface font-medium shadow-sm" : "text-muted")}>Wijzigingen</Link>}
            {canSecurity && <Link role="tab" aria-selected={tab === "beveiliging"} href="/auditlog?tab=beveiliging" className={cn("h-7 rounded px-2.5 text-[12.5px] leading-7", tab === "beveiliging" ? "bg-surface font-medium shadow-sm" : "text-muted")}>Inloggen & beveiliging</Link>}
          </div>
          <form className="flex gap-2" action="/auditlog">
            <input type="hidden" name="tab" value={tab} />
            <input name="q" defaultValue={q} placeholder="Zoeken in logboek…" aria-label="Zoeken in logboek"
              className="h-8 w-56 rounded-md border border-border bg-surface px-2.5 text-[13px] placeholder:text-subtle focus:border-accent focus:outline-none" />
            <button className={buttonClasses("secondary", "sm")}>Zoeken</button>
          </form>
        </div>
        <DataTable rows={rows} rowKey={(r) => r.id} caption="Logboek"
          empty={<EmptyState icon={ScrollText} title="Geen regels gevonden" description={q ? "Pas je zoekopdracht aan." : "Nog geen activiteit vastgelegd."} />}
          columns={[
            { key: "t", header: "Moment", className: "whitespace-nowrap tabular text-muted", cell: (r) => formatDateTime(r.occurredAt) },
            { key: "w", header: "Gebeurtenis", cell: (r) => <><span>{r.summary}</span><Changes changes={r.changes} /></> },
            { key: "a", header: "Door", hideOnMobile: true, className: "text-muted", cell: (r) => r.actorLabel },
            { key: "ip", header: "IP-adres", hideOnMobile: true, className: "text-muted tabular", cell: (r) => r.ipAddress ?? "–" },
          ]} />
        <div className="flex items-center justify-between border-t border-border px-5 py-3 text-[13px] text-muted">
          <span>{total} regels · pagina {page} van {pages}</span>
          <span className="flex gap-2">
            {page > 1 && <Link className={buttonClasses("secondary", "sm")} href={href({ pagina: page - 1 })}>Vorige</Link>}
            {page < pages && <Link className={buttonClasses("secondary", "sm")} href={href({ pagina: page + 1 })}>Volgende</Link>}
          </span>
        </div>
      </Card>
      <p className="mt-3 text-xs text-muted">Het logboek kan door niemand worden gewijzigd of gewist; de database weigert dat.</p>
    </>
  );
}
