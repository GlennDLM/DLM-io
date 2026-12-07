import { PageHeader } from "@/components/ui/page-header";
import { requireInternalTool } from "@/server/tool-page";
import { UtmTool } from "./utm-tool";

export const metadata = { title: "UTM-generator" };
export default async function UtmPage() {
  const { tool } = await requireInternalTool("utm");
  return (<><PageHeader title={tool.name} breadcrumbs={[{ label: "Tools", href: "/tools" }, { label: tool.name }]} description={tool.description ?? undefined} /><UtmTool /></>);
}
