import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/format";
import { INTERVAL, type CheckState } from "@/lib/hosting";
import type { HostingRow } from "@/server/hosting";

export const nlDate = (d: string) => d.slice(0, 10).split("-").reverse().join("-");

export function RenewalCell({ r }: { r: Pick<HostingRow, "renewalDate" | "renewalState" | "autoRenew" | "status" | "interval"> }) {
  if (!r.renewalDate) return <span className="text-subtle">{r.interval === "ONCE" ? "Eenmalig" : "–"}</span>;
  const tone = r.renewalState === "overdue" ? "font-medium text-danger" : r.renewalState === "soon" ? "font-medium text-warning" : "";
  const note = r.status === "CANCELLED" ? "stopt" : r.renewalState === "overdue" ? "verlopen" : r.autoRenew ? null : "handmatig";
  return <span className={cn("whitespace-nowrap", tone)}>{nlDate(r.renewalDate)}{note && <span className="ml-1 text-xs font-normal text-muted">({note})</span>}</span>;
}

const CHECK: Record<CheckState, { label: string; tone: "success" | "warning" | "danger" | "neutral" }> = {
  ok: { label: "In orde", tone: "success" }, warning: { label: "SSL verloopt", tone: "warning" }, error: { label: "Probleem", tone: "danger" },
  unchecked: { label: "Nog niet gecontroleerd", tone: "neutral" }, off: { label: "Uit", tone: "neutral" },
};
export function CheckBadge({ state }: { state: CheckState }) {
  if (state === "off") return <span className="text-subtle">–</span>;
  return <Badge tone={CHECK[state].tone}>{CHECK[state].label}</Badge>;
}

export function Money({ cents, interval, muted }: { cents: number | null; interval: HostingRow["interval"]; muted?: boolean }) {
  if (cents === null) return <span className="text-subtle">–</span>;
  return <span className={cn("tabular whitespace-nowrap", muted && "text-muted")}>{formatCents(cents)} <span className="text-xs text-muted">{INTERVAL[interval].per}</span></span>;
}
