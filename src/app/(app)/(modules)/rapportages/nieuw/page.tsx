import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { isoDay, previousPeriod, periodBounds } from "@/lib/reports";
import { todayAmsterdam } from "@/lib/tasks";
import { requirePagePermission } from "@/server/auth/current-user";
import { reportFormOptions } from "@/server/reports";
import { NewReportForm } from "./new-report-form";

export const metadata = { title: "Nieuwe rapportage" };

export default async function NewReportPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("rapportages.aanmaken");
  const sp = await searchParams;
  const options = await reportFormOptions(me);
  const today = todayAmsterdam();
  const quick = (["MONTHLY", "QUARTERLY", "YEARLY"] as const).map((f) => {
    const p = previousPeriod(f, periodBounds(f, today).start);
    return { key: f, start: isoDay(p.start), end: isoDay(p.end) };
  });
  return (
    <>
      <PageHeader title="Nieuwe rapportage" breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: "Nieuw" }]}
        description="Kies klant, sjabloon en periode. Daarna vul je de blokken in de bouwer." />
      <Card className="max-w-3xl p-5">
        <NewReportForm options={options} quick={quick} me={me.id} defaultClientId={sp.klant ?? ""} />
      </Card>
    </>
  );
}
