import { PageHeader } from "@/components/ui/page-header";
import { HOSTING_KIND } from "@/lib/hosting";
import { requirePagePermission } from "@/server/auth/current-user";
import { assetDetail, findAssetFor, hostingFormOptions } from "@/server/hosting";
import { AssetCard } from "./asset-card";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("hosting.bekijken");
  const a = await findAssetFor(me, (await params).id, "hosting.bekijken", "page");
  return { title: a.name };
}

export default async function AssetPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("hosting.bekijken");
  const { id } = await params;
  const [a, options] = await Promise.all([assetDetail(me, id), hostingFormOptions(me)]);
  return (
    <>
      <PageHeader title={a.name} breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Hosting & domeinen", href: "/werkplekken/hosting" }, { label: a.name }]}
        description={[HOSTING_KIND[a.kind].label, a.client?.name ?? "Intern", a.provider].filter(Boolean).join(" · ")} />
      <AssetCard key={a.id} a={a} options={options} />
    </>
  );
}
