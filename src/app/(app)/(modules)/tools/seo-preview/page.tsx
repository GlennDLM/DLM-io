import { PageHeader } from "@/components/ui/page-header";
import { requireInternalTool } from "@/server/tool-page";
import { SeoPreview } from "./seo-preview";

export const metadata = { title: "SEO-preview" };
export default async function SeoPreviewPage() {
  const { tool } = await requireInternalTool("seo-preview");
  return (<><PageHeader title={tool.name} breadcrumbs={[{ label: "Tools", href: "/tools" }, { label: tool.name }]} description={tool.description ?? undefined} /><SeoPreview /></>);
}
