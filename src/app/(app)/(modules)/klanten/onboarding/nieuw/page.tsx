import { PageHeader } from "@/components/ui/page-header";
import { requirePagePermission } from "@/server/auth/current-user";
import { onboardingFormOptions } from "@/server/onboarding";
import { NewOnboardingForm } from "./new-onboarding-form";

export const metadata = { title: "Nieuwe onboarding" };

export default async function NewOnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const me = await requirePagePermission("onboarding.aanmaken");
  const sp = await searchParams;
  const options = await onboardingFormOptions(me);
  const clientId = sp.klant && options.clients.some((c) => c.value === sp.klant) ? sp.klant : "";
  const basis = options.templates.find((t) => t.name === "Basis");
  return (
    <>
      <PageHeader title="Nieuwe onboarding" breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: "Onboarding", href: "/klanten/onboarding" }, { label: "Nieuw" }]}
        description="Kies de klant en de templates die passen bij de afgenomen diensten. Daarna deel je de intakelink met de klant." />
      <NewOnboardingForm options={options} selected={basis ? [basis.id] : []}
        initial={{ title: "", clientId, contractId: "", projectId: sp.project ?? "", ownerId: me.id, dueDate: "", intro: "" }} />
    </>
  );
}
