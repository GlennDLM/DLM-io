import { PageHeader } from "@/components/ui/page-header";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import { requirePagePermission } from "@/server/auth/current-user";
import { contractFormOptions } from "@/server/contracts";
import { NewContractForm } from "./new-contract-form";

export const metadata = { title: "Nieuw contract" };

export default async function NewContractPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("contracten.aanmaken");
  const sp = await searchParams;
  const opts = await contractFormOptions(me);
  const clientId = sp.klant && opts.clients.some((c) => c.value === sp.klant) ? sp.klant : "";
  return (
    <>
      <PageHeader title="Nieuw contract" breadcrumbs={[{ label: "Sales", href: "/sales/pipeline" }, { label: "Contracten", href: "/sales/contracten" }, { label: "Nieuw" }]}
        description="Leg de afspraken vast. Daarna voeg je diensten, deliverables en terugkerend werk toe; het contract start pas als je het op Lopend zet." />
      <NewContractForm clients={opts.clients} staff={opts.staff}
        initial={{ title: "", clientId, startDate: isoDay(todayAmsterdam()), endDate: "", noticeMonths: 1, autoRenew: true, renewalMonths: "12", ownerId: me.id,
          includedHours: "", includedWork: "", extraRate: "", billingDay: 1, autoInvoice: true, notes: "" }} />
    </>
  );
}
