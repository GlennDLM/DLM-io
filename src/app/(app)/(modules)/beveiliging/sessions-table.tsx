"use client";

import { useTransition } from "react";
import { MonitorSmartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatRelative } from "@/lib/format";
import { revokeAnySession } from "./actions";

export type AnySession = { id: string; user: string; email: string; current: boolean; ua: string | null; ip: string | null; createdAt: string; lastSeenAt: string };

export function SessionsTable({ rows, canRevoke }: { rows: AnySession[]; canRevoke: boolean }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <DataTable rows={rows} rowKey={(r) => r.id} caption="Actieve sessies"
      empty={<EmptyState icon={MonitorSmartphone} title="Geen actieve sessies" />}
      columns={[
        { key: "user", header: "Gebruiker", cell: (r) => <span><span className="block font-medium">{r.user}{r.current && <Badge className="ml-2" tone="success">jij, nu</Badge>}</span><span className="block text-xs text-muted">{r.email}</span></span> },
        { key: "device", header: "Apparaat", hideOnMobile: true, className: "max-w-[280px] truncate text-muted", cell: (r) => <span title={r.ua ?? ""}>{r.ua?.slice(0, 60) ?? "Onbekend"}</span> },
        { key: "ip", header: "IP-adres", hideOnMobile: true, className: "text-muted tabular", cell: (r) => r.ip ?? "–" },
        { key: "seen", header: "Laatst actief", className: "whitespace-nowrap text-muted", cell: (r) => <span title={formatDateTime(r.lastSeenAt)}>{formatRelative(r.lastSeenAt)}</span> },
        { key: "act", header: "", align: "right", cell: (r) => canRevoke && !r.current && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { const x = await revokeAnySession(r.id); toast(x.message, x.ok ? "success" : "error"); })}>Beëindigen</Button>
        ) },
      ]} />
  );
}
