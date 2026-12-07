import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, StatTile } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { contractCode, isoDate } from "@/lib/contracts";
import { formatDateLong, formatDateTime } from "@/lib/format";
import { ONBOARDING_STATUS, blockingItems, onboardingProgress, type ItemKind, type ItemStatus } from "@/lib/onboarding";
import { quoteCode } from "@/lib/sales";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { fixedUrl } from "@/server/mail";
import { listTemplates, onboardingDetail, onboardingFormOptions } from "@/server/onboarding";
import { HeaderForm, IntakeLink, ItemsPanel, OnboardingStatusActions } from "./onboarding-ui";

export const metadata = { title: "Onboarding" };

export default async function OnboardingPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("onboarding.bekijken");
  const { id } = await params;
  const [o, options, templates] = await Promise.all([onboardingDetail(me, id), onboardingFormOptions(me), listTemplates({ activeOnly: true })]);
  const canEdit = can(me, "onboarding.bewerken");
  const items = o.items.map((i) => ({ ...i, status: i.status as ItemStatus, kind: i.kind as ItemKind }));
  const p = onboardingProgress(items);
  const blocking = blockingItems(items);
  const st = ONBOARDING_STATUS[o.status];
  return (
    <>
      <PageHeader title={o.title} breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: "Onboarding", href: "/klanten/onboarding" }, { label: o.title }]}
        description={<span className="flex flex-wrap items-center gap-2"><Badge tone={st.tone}>{st.label}</Badge><Link href={`/klanten/${o.client.id}`} className="hover:text-accent">{o.client.name}</Link>
          {o.contract && <> · <Link href={`/sales/contracten/${o.contract.id}`} className="hover:text-accent">{contractCode(o.contract.number)}</Link></>}
          {o.project && <> · <Link href={`/projecten/${o.project.id}`} className="hover:text-accent">{o.project.name}</Link></>}
          {o.quote && <> · uit offerte <Link href={`/sales/offertes/${o.quote.id}`} className="hover:text-accent">{quoteCode(o.quote.number)}</Link></>}</span>}
        actions={<OnboardingStatusActions id={o.id} status={o.status} canEdit={canEdit} canDelete={can(me, "onboarding.verwijderen")} />} />

      {blocking.length > 0 && o.status === "OPEN" && (
        <div role="status" className="mb-4 rounded-md border border-danger/40 bg-danger/5 px-4 py-2.5 text-[13.5px]">
          <strong>Blokkeert {o.project ? "het project" : "de start"}:</strong> {blocking.map((b) => b.title).join(", ")}.
        </div>
      )}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border bg-surface p-4"><p className="mb-2 text-[12.5px] text-muted">Voortgang</p><Progress value={p.percent} label="Voortgang verplichte onderdelen" tone={p.percent === 100 ? "success" : "accent"} /><p className="mt-1 text-[12px] text-muted">{p.done} van {p.total} verplicht afgerond</p></div>
        <StatTile label="Te controleren" value={p.toReview} sub="aangeleverd door de klant" />
        <StatTile label="Wacht op klant" value={p.waiting} sub={o.dueDate ? `aanleveren vóór ${formatDateLong(o.dueDate)}` : "geen deadline"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0">
          <ItemsPanel onboardingId={o.id} canEdit={canEdit} cancelled={o.status === "CANCELLED"} templates={templates.map((t) => ({ id: t.id, name: t.name }))}
            items={items.map((i) => ({
              id: i.id, title: i.title, category: i.category, kind: i.kind, instructions: i.instructions, link: i.link, required: i.required, blocksProject: i.blocksProject, status: i.status,
              answer: i.answer, reviewNote: i.reviewNote, deliveredAt: i.deliveredAt?.toISOString() ?? null, files: i.files.map((f) => ({ id: f.id, name: f.name, size: Number(f.size) })),
            }))} />
        </div>
        <aside className="space-y-4">
          <Card>
            <CardHeader title="Intakelink voor de klant" />
            <IntakeLink id={o.id} url={fixedUrl(`/i/${o.token}`)} active={o.status !== "CANCELLED"} canEdit={canEdit} />
          </Card>
          {canEdit ? (
            <Card>
              <CardHeader title="Gegevens" />
              <HeaderForm id={o.id} options={options}
                v={{ title: o.title, clientId: o.clientId, contractId: o.contractId ?? "", projectId: o.projectId ?? "", ownerId: o.ownerId ?? "", dueDate: o.dueDate ? isoDate(o.dueDate) : "", intro: o.intro ?? "" }} />
            </Card>
          ) : (
            <Card><CardHeader title="Gegevens" /><p className="px-4 pb-4 text-[13px]">Verantwoordelijke: {o.owner?.name ?? "niemand"}</p></Card>
          )}
          <Card>
            <CardHeader title="Historie" />
            <ul className="space-y-1.5 px-4 pb-4 text-[12.5px]">{o.events.map((e) => <li key={e.id}>{e.summary} <span className="text-muted">· {e.actorLabel} · {formatDateTime(e.occurredAt)}</span></li>)}</ul>
          </Card>
        </aside>
      </div>
    </>
  );
}
