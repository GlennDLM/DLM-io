import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { buttonClasses } from "@/components/ui/button";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { visibleTools } from "@/server/tools";
import { ToolsOverview } from "./tools-overview";

export const metadata = { title: "Tools" };

export default async function ToolsPage() {
  const me = await requirePagePermission("tools.bekijken");
  const tools = await visibleTools(me);
  return (
    <>
      <PageHeader title="Tools" breadcrumbs={[{ label: "Tools" }]} description="De gereedschapskist van De Leo Media. Markeer je favorieten met een ster; die staan ook in het menu en op je dashboard."
        actions={can(me, "tools.bewerken") ? <Link href="/instellingen#tools" className={buttonClasses("secondary", "sm")}>Tools beheren</Link> : undefined} />
      <ToolsOverview tools={tools} />
    </>
  );
}
