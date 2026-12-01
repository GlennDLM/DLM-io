import { notFound } from "next/navigation";
import { env } from "@/lib/env";
import { PageHeader } from "@/components/ui/page-header";
import { DesignShowcase } from "./showcase";

export const metadata = { title: "Designsysteem & ontwerpen" };

/** Alleen beschikbaar in ontwikkel- en testomgevingen. */
export default function DesignPage() {
  if (env.APP_ENV === "production") notFound();
  return (
    <>
      <PageHeader title="Designsysteem & ontwerpen" breadcrumbs={[{ label: "Systeem" }, { label: "Designsysteem" }]}
        description="Centrale componenten en visuele ontwerpen voor toekomstige modules. Nieuwe modules gebruiken uitsluitend deze bouwstenen." />
      <DesignShowcase />
    </>
  );
}
