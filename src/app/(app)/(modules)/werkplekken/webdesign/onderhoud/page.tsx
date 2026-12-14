import Link from "next/link";
import { Wrench } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { MAINTENANCE } from "@/lib/websites";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { listWebsites, maintenanceChecklist } from "@/server/websites";
import { MaintenanceCell } from "../webdesign-ui";
import { ChecklistEditor } from "./checklist-editor";

export const metadata = { title: "Onderhoud · Webdesign" };

export default async function MaintenancePage() {
  const me = await requirePagePermission("webdesign.bekijken");
  const [rows, checklist] = await Promise.all([listWebsites(me, { maintenance: "ja" }), maintenanceChecklist()]);
  const sorted = [...rows].sort((a, b) => (a.nextMaintenanceAt ?? "9999").localeCompare(b.nextMaintenanceAt ?? "9999"));
  return (
    <>
      <PageHeader title="Onderhoud" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Webdesign", href: "/werkplekken/webdesign" }, { label: "Onderhoud" }]}
        description="Websites met periodiek onderhoud, op volgorde van de volgende beurt. Een week van tevoren komt er automatisch een taak bij de verantwoordelijke." />
      <div className="grid gap-5 lg:grid-cols-[1fr_22rem]">
        <Card>
          <DataTable caption="Onderhoudsplanning" rows={sorted} rowKey={(r) => r.id}
            empty={<EmptyState icon={Wrench} title="Geen websites met onderhoud" description="Stel bij een website een onderhoudsfrequentie in via Bewerken." />}
            columns={[
              { key: "next", header: "Volgende beurt", cell: (r) => <MaintenanceCell r={r} /> },
              { key: "site", header: "Website", cell: (r) => (
                <Link href={`/werkplekken/webdesign/${r.id}`} className="block min-w-0">
                  <span className="block font-medium hover:text-accent">{r.domain}</span>
                  <span className="block text-xs text-muted">{r.client.name}</span>
                </Link>
              ) },
              { key: "freq", header: "Frequentie", cell: (r) => MAINTENANCE[r.maintenance], hideOnMobile: true },
              { key: "who", header: "Wie", cell: (r) => r.maintenanceAssignee?.name ?? r.lead?.name ?? <span className="text-subtle">–</span>, hideOnMobile: true },
            ]} />
        </Card>
        <Card className="h-fit">
          <CardHeader title="Checklist" description="Deze punten staan klaar bij elke onderhoudsbeurt." />
          <ChecklistEditor items={checklist.items} canEdit={can(me, "instellingen.bewerken")} />
        </Card>
      </div>
    </>
  );
}
