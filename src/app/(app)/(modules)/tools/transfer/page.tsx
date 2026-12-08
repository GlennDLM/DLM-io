import { PageHeader } from "@/components/ui/page-header";
import { scopeFor } from "@/server/clients";
import { timeFormOptions } from "@/server/hours";
import { storageMode } from "@/server/storage";
import { requireInternalTool } from "@/server/tool-page";
import { TRANSFER_LIMITS, listTransfers, storageInUse } from "@/server/transfers";
import { TransferTool } from "./transfer-tool";

export const metadata = { title: "Transfertool" };
export default async function TransferPage() {
  const { me, tool } = await requireInternalTool("transfer");
  const [rows, opts, used] = await Promise.all([listTransfers(me), timeFormOptions(me), storageInUse()]);
  return (
    <>
      <PageHeader title={tool.name} breadcrumbs={[{ label: "Tools", href: "/tools" }, { label: tool.name }]}
        description="Grote bestanden veilig delen met klanten en partners. Links verlopen automatisch en bestanden worden daarna verwijderd." />
      <TransferTool rows={rows} clients={opts.clients} projects={opts.projects} mode={storageMode()}
        canCreate={!!scopeFor(me, "transfers.aanmaken")} canRevoke={!!scopeFor(me, "transfers.verwijderen")} canDeleteAll={scopeFor(me, "transfers.verwijderen") === "alles"}
        limits={{ maxFileBytes: TRANSFER_LIMITS.maxFileBytes, maxTotalBytes: TRANSFER_LIMITS.maxTotalBytes, maxDays: TRANSFER_LIMITS.maxDays, maxFiles: TRANSFER_LIMITS.maxFiles, capBytes: TRANSFER_LIMITS.storageCapBytes, usedBytes: used }} />
    </>
  );
}
