import { PageHeader } from "@/components/ui/page-header";
import { type ItemKind } from "@/lib/onboarding";
import { requirePagePermission } from "@/server/auth/current-user";
import { listTemplates } from "@/server/onboarding";
import { TemplatesEditor } from "./templates-editor";

export const metadata = { title: "Onboardingtemplates" };

export default async function TemplatesPage() {
  await requirePagePermission("instellingen.bewerken");
  const ts = await listTemplates();
  return (
    <>
      <PageHeader title="Onboardingtemplates" breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: "Onboarding", href: "/klanten/onboarding" }, { label: "Templates" }]}
        description="Standaardlijsten met wat we per dienst van de klant nodig hebben. Koppel een template aan een dienst (Sales → Diensten) zodat het bij een overdracht automatisch wordt gebruikt. Bestaande onboardings veranderen niet mee." />
      <TemplatesEditor templates={ts.map((t) => ({
        id: t.id, name: t.name, description: t.description ?? "", isActive: t.isActive, services: t.services.map((s) => s.name),
        items: t.items.map((i) => ({ key: i.id, title: i.title, category: i.category, kind: i.kind as ItemKind, instructions: i.instructions ?? "", link: i.link ?? "", required: i.required, blocksProject: i.blocksProject })),
      }))} />
    </>
  );
}
