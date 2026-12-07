import { PageHeader } from "@/components/ui/page-header";
import { requireInternalTool } from "@/server/tool-page";
import { PasswordTool } from "./password-tool";

export const metadata = { title: "Wachtwoordgenerator" };
export default async function PasswordPage() {
  const { tool } = await requireInternalTool("wachtwoord");
  return (<><PageHeader title={tool.name} breadcrumbs={[{ label: "Tools", href: "/tools" }, { label: tool.name }]} description={tool.description ?? undefined} /><PasswordTool /></>);
}
