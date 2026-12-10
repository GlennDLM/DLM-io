import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { requirePagePermission } from "@/server/auth/current-user";
import { listTemplates } from "@/server/reports";
import { TemplateEditor } from "../template-ui";

export const metadata = { title: "Sjabloon" };

export default async function TemplatePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("instellingen.bewerken");
  const { id } = await params;
  const t = (await listTemplates()).find((x) => x.id === id);
  if (!t) notFound();
  return (
    <>
      <PageHeader title={t.name} breadcrumbs={[{ label: "Rapportages", href: "/rapportages" }, { label: "Sjablonen", href: "/rapportages/sjablonen" }, { label: t.name }]}
        description="Bepaal welke blokken in welke volgorde klaarstaan. Cijfers en teksten vul je per rapportage in." />
      <TemplateEditor key={t.id} t={t} />
    </>
  );
}
