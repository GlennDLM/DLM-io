import { notFound } from "next/navigation";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { buttonClasses } from "@/components/ui/button";
import { requirePagePermission } from "@/server/auth/current-user";
import { visibleTools } from "@/server/tools";

export const metadata = { title: "Tool" };

/** Externe tool binnen de Workspace (alleen als de beheerder dat zo instelt én de site inbedden toestaat). */
export default async function OpenToolPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("tools.bekijken");
  const { id } = await params;
  const tool = (await visibleTools(me)).find((t) => t.id === id && t.kind === "EXTERNAL");
  if (!tool) notFound();
  return (
    <>
      <PageHeader title={tool.name} breadcrumbs={[{ label: "Tools", href: "/tools" }, { label: tool.name }]} description={tool.description ?? undefined}
        actions={<a href={tool.url} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "sm")}><ExternalLink className="size-4" />Openen in nieuw tabblad</a>} />
      <div className="overflow-hidden rounded-lg border border-border bg-surface">
        <iframe src={tool.url} title={tool.name} className="h-[calc(100vh-14rem)] min-h-[32rem] w-full" referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads" />
      </div>
      <p className="mt-2 text-xs text-muted">Blijft dit vlak leeg? Dan staat de site inbedden niet toe; gebruik “Openen in nieuw tabblad”. Een beheerder kan de tool dan op “nieuw tabblad” zetten.</p>
    </>
  );
}
