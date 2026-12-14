import { cn } from "@/lib/cn";
import type { WebsiteRow } from "@/server/websites";

export const nlDate = (d: string) => d.split("-").reverse().join("-");

export function MaintenanceCell({ r }: { r: Pick<WebsiteRow, "maintenance" | "maintenanceState" | "nextMaintenanceAt"> }) {
  if (r.maintenance === "NONE") return <span className="text-subtle">–</span>;
  return (
    <span className={cn(r.maintenanceState === "late" ? "font-medium text-danger" : r.maintenanceState === "soon" ? "font-medium text-warning" : "text-muted")}>
      {r.nextMaintenanceAt ? nlDate(r.nextMaintenanceAt) : "–"}{r.maintenanceState === "late" ? " (te laat)" : ""}
    </span>
  );
}
