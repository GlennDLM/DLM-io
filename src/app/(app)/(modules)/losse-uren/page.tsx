import type { Prisma } from "@prisma/client";
import { PageHeader } from "@/components/ui/page-header";
import { PlanningNav } from "@/components/layout/planning-nav";
import { db } from "@/lib/db";
import { LOOSE_OPEN, isoDay, monthKey, type LooseStatusKey } from "@/lib/hours";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { timeFormOptions } from "@/server/hours";
import { canInvoice, canProcessLoose, looseScopeWhere, looseValueCents } from "@/server/loose-hours";
import { avatarUrl } from "@/server/team";
import { LoosePage, type LooseItem } from "./loose-ui";

export const metadata = { title: "Losse uren & meerwerk" };

const TABS: Record<string, LooseStatusKey[] | null> = {
  nieuw: ["SUBMITTED"], controle: ["IN_REVIEW"], info: ["INFO_NEEDED"], goedgekeurd: ["APPROVED"], facturatie: ["READY_TO_INVOICE"],
  gefactureerd: ["INVOICED", "PAID"], afgehandeld: ["IN_CONTRACT", "NON_BILLABLE", "REJECTED"], alle: null,
};

export default async function LooseHoursPage({ searchParams }: { searchParams: Promise<{ tab?: string; groep?: string; open?: string; nieuw?: string }> }) {
  const me = await requirePagePermission("losse_uren.bekijken");
  const sp = await searchParams;
  const processor = canProcessLoose(me);
  const scope = (await looseScopeWhere(me))!;
  const tab = processor && sp.tab && sp.tab in TABS ? sp.tab : processor ? "nieuw" : "mijn";
  const include = {
    user: { select: { id: true, name: true, avatarUpdatedAt: true } }, client: { select: { id: true, name: true } }, project: { select: { id: true, name: true } },
    rate: { select: { name: true } }, invoiceRequest: { select: { number: true } }, events: { orderBy: { occurredAt: "desc" as const }, take: 30 },
  } satisfies Prisma.LooseHoursInclude;

  const statusFilter = processor ? TABS[tab] : null;
  const [items, counts, invoiceRequests, rates, allClients, timeOptions] = await Promise.all([
    db.looseHours.findMany({
      where: processor ? { AND: [scope, statusFilter ? { status: { in: statusFilter } } : {}] } : { userId: me.id },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 500, include,
    }),
    processor ? db.looseHours.groupBy({ by: ["status"], _count: true, _sum: { minutes: true } }) : Promise.resolve([]),
    processor ? db.invoiceRequest.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { client: { select: { name: true } }, contract: { select: { id: true, number: true } }, hostingAsset: { select: { id: true, name: true } }, _count: { select: { looseHours: true, lines: true } } } }) : Promise.resolve([]),
    processor ? db.hourlyRate.findMany({ where: { isActive: true }, orderBy: [{ isDefault: "desc" }, { name: "asc" }] }) : Promise.resolve([]),
    processor ? db.client.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true, rateId: true } }) : Promise.resolve([]),
    can(me, "losse_uren.aanmaken") ? timeFormOptions(me) : null,
  ]);
  // Openstaande waarde: goedgekeurd + klaar voor facturatie
  const valued = processor ? await db.looseHours.findMany({ where: { status: { in: ["APPROVED", "READY_TO_INVOICE"] } }, select: { status: true, minutes: true, billableMinutes: true, rateCents: true, discountPercent: true } }) : [];
  const openValue = valued.reduce((s, l) => s + looseValueCents(l), 0);
  const toInvoice = valued.filter((l) => l.status === "APPROVED");

  const toItem = (l: (typeof items)[number]): LooseItem => ({
    id: l.id, number: l.number, date: isoDay(l.date), month: monthKey(l.date), minutes: l.minutes, billableMinutes: l.billableMinutes, description: l.description,
    reason: l.reason, priceAgreed: l.priceAgreed, priceAgreement: l.priceAgreement, notes: l.notes, status: l.status, reviewNote: l.reviewNote,
    user: { id: l.user.id, name: l.user.name, avatar: avatarUrl(l.user) }, client: l.client, project: l.project, clientId: l.clientId, projectId: l.projectId,
    invoiceNumber: l.invoiceRequest?.number ?? null,
    // Tarieven en bedragen alleen voor wie verwerkt (masterplan §16.5: geen vertrouwelijke financiële gegevens voor medewerkers)
    rateId: processor ? l.rateId : null, rateName: processor ? l.rate?.name ?? null : null, rateCents: processor ? l.rateCents : null,
    discountPercent: processor ? l.discountPercent : null, valueCents: processor ? looseValueCents(l) : null,
    events: processor || l.userId === me.id ? l.events.map((e) => ({ id: e.id, at: e.occurredAt.toISOString(), summary: e.summary, actor: e.actorLabel })) : [],
  });
  const count = (keys: LooseStatusKey[]) => counts.filter((c) => keys.includes(c.status)).reduce((s, c) => s + c._count, 0);

  return (
    <>
      <PageHeader title="Planning & uren" breadcrumbs={[{ label: "Planning & uren", href: "/uren" }, { label: "Losse uren & meerwerk" }]}
        description={processor ? "Inbox voor losse uren en meerwerk: controleren, verwerken en klaarzetten voor facturatie." : "Registreer losse werkzaamheden voor klanten; Arshed verwerkt ze voor de facturatie."} />
      <PlanningNav user={me} active="losse-uren" />
      <LoosePage
        processor={processor} canInvoice={processor && canInvoice(me)} canSubmit={!!timeOptions} tab={tab} group={sp.groep ?? "geen"} openId={sp.open ?? null} openNew={sp.nieuw === "1"}
        items={items.map(toItem)} timeOptions={timeOptions}
        tabs={processor ? [
          { key: "nieuw", label: "Nieuw", count: count(["SUBMITTED"]) }, { key: "controle", label: "Ter beoordeling", count: count(["IN_REVIEW"]) },
          { key: "info", label: "Info nodig", count: count(["INFO_NEEDED"]) }, { key: "goedgekeurd", label: "Nog te factureren", count: count(["APPROVED"]) },
          { key: "facturatie", label: "Klaar voor facturatie", count: count(["READY_TO_INVOICE"]) }, { key: "gefactureerd", label: "Gefactureerd", count: count(["INVOICED", "PAID"]) },
          { key: "afgehandeld", label: "Contract / niet-declarabel / afgewezen", count: count(["IN_CONTRACT", "NON_BILLABLE", "REJECTED"]) }, { key: "alle", label: "Alles", count: counts.reduce((n, c) => n + c._count, 0) },
        ] : []}
        stats={processor ? { open: count(LOOSE_OPEN), info: count(["INFO_NEEDED"]), toInvoiceMinutes: toInvoice.reduce((s, l) => s + (l.billableMinutes ?? l.minutes), 0), toInvoiceCents: toInvoice.reduce((s, l) => s + looseValueCents(l), 0), openValueCents: openValue } : null}
        rates={rates.map((r) => ({ value: r.id, label: `${r.name} – € ${(r.cents / 100).toLocaleString("nl-NL", { minimumFractionDigits: 2 })}`, isDefault: r.isDefault }))}
        clients={allClients.map((c) => ({ value: c.id, label: c.name, rateId: c.rateId }))}
        invoiceRequests={invoiceRequests.map((r) => ({ id: r.id, number: r.number, client: r.client.name, period: r.period, status: r.status, totalCents: r.totalCents, count: r._count.looseHours, lineCount: r._count.lines, contract: r.contract, hosting: r.hostingAsset, createdAt: r.createdAt.toISOString() }))}
      />
    </>
  );
}
