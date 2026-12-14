import { PageHeader } from "@/components/ui/page-header";
import { requirePagePermission } from "@/server/auth/current-user";
import { mailConfigured } from "@/server/mail";
import { findReportFor, reportDetail, reportFormOptions } from "@/server/reports";
import { ReportBuilder } from "./report-builder";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("rapportages.bekijken");
  const r = await findReportFor(me, (await params).id, "rapportages.bekijken", "page");
  return { title: r.title };
}

export default async function ReportPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("rapportages.bekijken");
  const { id } = await params;
  const [r, options] = await Promise.all([reportDetail(me, id), reportFormOptions(me)]);
  return (
    <>
      <PageHeader title={r.title} breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: r.code }]}
        description={<>{r.client.name} · {r.period}{r.dueDate ? ` · deadline ${r.dueDate.split("-").reverse().join("-")}` : ""}{r.owner ? ` · ${r.owner.name}` : ""}</>} />
      <ReportBuilder key={r.id} r={r} staff={options.staff} projects={options.projects} mailReady={mailConfigured()} />
    </>
  );
}
