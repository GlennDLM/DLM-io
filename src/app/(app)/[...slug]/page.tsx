import { notFound } from "next/navigation";
import Link from "next/link";
import { Construction } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { ALL_MODULES, NAV_SECTIONS, PHASES } from "@/lib/navigation";

/**
 * Vangt routes van modules die nog niet gebouwd zijn. Toont eerlijk in welke
 * fase de module komt – geen nepdata of niet-werkende knoppen.
 * Onbekende routes geven een 404.
 */
export default async function PlannedModulePage({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const mod = ALL_MODULES.find((m) => m.href === `/${slug[0]}` && m.status === "gepland");
  if (!mod || slug.length > 1) notFound();
  const section = NAV_SECTIONS.find((s) => s.modules.includes(mod))!;
  const phaseNr = parseInt(mod.phase, 10);
  const phase = PHASES.find((p) => p.nr === phaseNr);

  return (
    <>
      <PageHeader title={mod.label} breadcrumbs={[{ label: section.label }, { label: mod.label }]} />
      <Card className="flex flex-col items-center px-6 py-14 text-center">
        <div className="mb-4 flex size-11 items-center justify-center rounded-full bg-surface-2 text-muted">
          <Construction className="size-5" aria-hidden />
        </div>
        <Badge tone="neutral">Gepland · fase {mod.phase}</Badge>
        <h2 className="mt-3 text-base font-semibold text-text">Deze module is nog niet gebouwd</h2>
        <p className="mt-1.5 max-w-md text-sm text-muted">{mod.description}</p>
        {phase && <p className="mt-1 text-[13px] text-subtle">Onderdeel van fase {phase.nr} – {phase.title}.</p>}
        <Link href="/" className={buttonClasses("secondary", "md", "mt-6")}>Terug naar dashboard</Link>
      </Card>
    </>
  );
}

// Alleen geplande modules zijn geldige routes; al het andere is een echte 404.
export const dynamicParams = false;
export function generateStaticParams() {
  return ALL_MODULES.filter((m) => m.status === "gepland").map((m) => ({ slug: [m.href.slice(1)] }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return { title: ALL_MODULES.find((m) => m.href === `/${slug[0]}`)?.label ?? "Niet gevonden" };
}
