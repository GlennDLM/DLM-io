import Link from "next/link";
import { ExternalLink, ImageIcon } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Card } from "@/components/ui/card";
import { WEBSITE_STATUS } from "@/lib/websites";
import { requirePagePermission } from "@/server/auth/current-user";
import { portfolio } from "@/server/websites";
import { nlDate } from "../webdesign-ui";

export const metadata = { title: "Portfolio · Webdesign" };

export default async function PortfolioPage() {
  const me = await requirePagePermission("webdesign.bekijken");
  const items = await portfolio(me);
  return (
    <>
      <PageHeader title="Portfolio" breadcrumbs={[{ label: "Werkplekken", href: "/werkplekken" }, { label: "Webdesign", href: "/werkplekken/webdesign" }, { label: "Portfolio" }]}
        description="Websites die we graag laten zien. Zet een website in het portfolio via Bewerken op de website." />
      {items.length === 0 ? (
        <Card><EmptyState icon={ImageIcon} title="Nog niets in het portfolio" description="Open een website, kies Bewerken en vink 'Opnemen in portfolio' aan." /></Card>
      ) : (
        <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" aria-label="Portfolio">
          {items.map((w) => (
            <li key={w.id} className="overflow-hidden rounded-xl border border-border bg-surface">
              <Link href={`/werkplekken/webdesign/${w.id}`} className="block">
                {w.image
                  ? // eslint-disable-next-line @next/next/no-img-element
                    <img src={w.image} alt={`Schermafbeelding van ${w.domain}`} className="aspect-[16/10] w-full border-b border-border object-cover object-top" />
                  : <div className="flex aspect-[16/10] items-center justify-center border-b border-border bg-surface-2 text-xs text-subtle">Geen afbeelding</div>}
              </Link>
              <div className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <span className="min-w-0">
                    <Link href={`/werkplekken/webdesign/${w.id}`} className="block truncate font-medium hover:text-accent">{w.label ?? w.domain}</Link>
                    <span className="block truncate text-xs text-muted">{w.client.name}{w.platform ? ` · ${w.platform}` : ""}{w.launchedAt ? ` · live sinds ${nlDate(w.launchedAt)}` : ""}</span>
                  </span>
                  {w.status !== "LIVE" && <Badge tone={WEBSITE_STATUS[w.status].tone}>{WEBSITE_STATUS[w.status].label}</Badge>}
                </div>
                {w.text && <p className="line-clamp-3 text-[13px] text-muted">{w.text}</p>}
                <div className="flex flex-wrap items-center gap-1.5">
                  {w.tags.map((t) => <Badge key={t}>{t}</Badge>)}
                  <a href={w.url} target="_blank" rel="noopener noreferrer" className="ml-auto inline-flex items-center gap-1 text-xs text-accent hover:underline">{w.domain}<ExternalLink className="size-3" /></a>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
