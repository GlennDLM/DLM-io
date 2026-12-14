import { PageHeader } from "@/components/ui/page-header";
import { Card, CardHeader } from "@/components/ui/card";
import { HOSTING_CSV_EXAMPLE } from "@/lib/hosting";
import { requirePagePermission } from "@/server/auth/current-user";
import { canFinance } from "@/server/hosting";
import { ImportForm } from "./import-form";

export const metadata = { title: "Importeren · Hosting & domeinen" };

export default async function ImportPage() {
  const me = await requirePagePermission("hosting.aanmaken");
  return (
    <>
      <PageHeader title="Importeren" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Hosting & domeinen", href: "/werkplekken/hosting" }, { label: "Importeren" }]}
        description="Zet een bestaande lijst met domeinen en hosting in één keer in de Workspace (CSV, bijvoorbeeld een export uit Excel of het klantpaneel van de provider)." />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card><CardHeader title="CSV-bestand" /><ImportForm /></Card>
        <Card className="h-fit min-w-0">
          <CardHeader title="Opbouw" />
          <div className="space-y-2 px-5 pb-5 text-[13px]">
            <p>Eerste regel met kolomnamen, gescheiden door puntkomma of komma. Alleen <strong>naam</strong> is verplicht; de rest mag leeg.</p>
            <ul className="list-disc space-y-0.5 pl-5 text-muted">
              <li><strong className="text-text">soort</strong>: domein (standaard), hosting, e-mail, licentie of overig</li>
              <li><strong className="text-text">naam</strong> of <strong className="text-text">domein</strong></li>
              <li><strong className="text-text">klant</strong>: exacte klantnaam; leeg = intern</li>
              <li><strong className="text-text">leverancier</strong>, <strong className="text-text">pakket</strong></li>
              <li><strong className="text-text">startdatum</strong>, <strong className="text-text">verlengdatum</strong>: 31-12-2026 of 2026-12-31</li>
              <li><strong className="text-text">periode</strong>: jaar (standaard), maand, kwartaal of eenmalig</li>
              <li><strong className="text-text">verkoop</strong>{canFinance(me) ? <>, <strong className="text-text">inkoop</strong></> : null}: bedrag per periode excl. btw, bijv. 15,00</li>
              <li><strong className="text-text">automatisch verlengen</strong>: ja (standaard) of nee</li>
            </ul>
            <p className="text-muted">Domeinen die al in de inventaris staan worden overgeslagen. Domeinen krijgen automatisch de dagelijkse SSL-controle. Zet geen wachtwoorden in het bestand.</p>
            <pre className="overflow-x-auto rounded-md bg-surface-2 p-2 text-[11.5px]">{HOSTING_CSV_EXAMPLE}</pre>
          </div>
        </Card>
      </div>
    </>
  );
}
