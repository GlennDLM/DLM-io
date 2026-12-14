import Link from "next/link";
import { Globe, Mail, MapPin, Phone } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Tabs } from "@/components/ui/tabs";
import { db } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { CLIENT_HEALTH, CLIENT_STATUS, formatClientNumber, healthSignals, NOTE_TYPES } from "@/lib/clients";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { avatarUrl } from "@/server/team";
import { findClientFor, scopeFor, staffOptions } from "@/server/clients";
import { TASK_ORDER, TASK_ROW_INCLUDE, taskFormOptions, taskScopeWhere, toTaskRow } from "@/server/tasks";
import { isoDay, todayAmsterdam } from "@/lib/tasks";
import { ClientTasks } from "./client-tasks";
import { timeFormOptions } from "@/server/hours";
import { LogTimeButton } from "../../uren/time-ui";
import { projectScopeWhere } from "@/server/projects";
import { PROJECT_CLOSED, PROJECT_STATUS, formatProjectNumber, projectProgress } from "@/lib/projects";
import { leadFormOptions, listLeads } from "@/server/sales";
import { listQuotes } from "@/server/quotes";
import { QUOTE_STATUS, leadCode, quoteCode } from "@/lib/sales";
import { formatCents } from "@/lib/format";
import { NewLeadButton } from "../../sales/lead-form";
import { listContracts } from "@/server/contracts";
import { CONTRACT_STATUS, contractCode } from "@/lib/contracts";
import { listOnboardings } from "@/server/onboarding";
import { ONBOARDING_STATUS } from "@/lib/onboarding";
import { Progress } from "@/components/ui/progress";
import { clientReports } from "@/server/reports";
import { REPORT_STATUS, reportTypeLabel } from "@/lib/reports";
import { ClientLogoUploader } from "@/components/client-logo-uploader";
import { clientHosting, canFinance, hostingFormOptions } from "@/server/hosting";
import { NewAssetButton } from "../../werkplekken/hosting/asset-form";
import { HostingList } from "../../werkplekken/hosting/hosting-list";
import { ClientActions, ContactsPanel, HealthPanel, LocationsPanel, NotesPanel, TeamPanel, WebsitesPanel } from "./client-card";

/** Titel alleen binnen het eigen bereik (anders zou de klantnaam via de paginatitel uitlekken). */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("klanten.bekijken");
  const c = await findClientFor(me, (await params).id, "klanten.bekijken", "page");
  return { title: c.name };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-[11rem_1fr] sm:gap-4">
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="min-w-0 text-[13.5px] break-words">{children ?? <span className="text-subtle">–</span>}</dd>
    </div>
  );
}

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePagePermission("klanten.bekijken");
  const { id } = await params;
  await findClientFor(me, id, "klanten.bekijken", "page");
  const c = await db.client.findUniqueOrThrow({
    where: { id },
    include: {
      accountManager: { select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true } },
      healthUpdatedBy: { select: { name: true } },
      members: {
        include: {
          user: { select: { id: true, name: true, jobTitle: true, avatarUpdatedAt: true } },
          disciplines: { include: { discipline: true }, orderBy: { discipline: { sortOrder: "asc" } } },
        },
        orderBy: { createdAt: "asc" },
      },
      contacts: { where: { deletedAt: null }, orderBy: [{ isPrimary: "desc" }, { firstName: "asc" }] },
      locations: { orderBy: { createdAt: "asc" } },
      websites: { where: { deletedAt: null }, orderBy: { createdAt: "asc" } },
      notes: { where: { deletedAt: null }, orderBy: [{ pinned: "desc" }, { occurredAt: "desc" }], take: 200, include: { author: { select: { id: true, name: true, avatarUpdatedAt: true } }, contact: { select: { firstName: true, lastName: true } } } },
      events: { orderBy: { occurredAt: "desc" }, take: 300 },
    },
  });

  const editScope = scopeFor(me, "klanten.bewerken");
  const canEdit = !!editScope && !!(await findClientFor(me, id, "klanten.bewerken").catch(() => null));
  const canDelete = can(me, "klanten.verwijderen") && !!(await findClientFor(me, id, "klanten.verwijderen").catch(() => null));
  const canAssign = can(me, "klanten.toewijzen") && !!(await findClientFor(me, id, "klanten.toewijzen").catch(() => null));
  const staff = canEdit || canAssign ? await staffOptions() : [];
  const disciplineOptions = canAssign ? (await db.discipline.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] })).map((d) => ({ id: d.id, name: d.name, domain: d.domain as "social" | "web" | "content" | null })) : [];
  // Team: accountmanager bovenaan (ook zonder vakgebieden), daarna de overige teamleden.
  const team = [
    ...(c.accountManager && !c.members.some((m) => m.userId === c.accountManagerId) ? [{ userId: c.accountManager.id, name: c.accountManager.name, jobTitle: c.accountManager.jobTitle, avatar: avatarUrl(c.accountManager), isAccountManager: true, role: null, disciplines: [] }] : []),
    ...c.members.map((m) => ({
      userId: m.userId, name: m.user.name, jobTitle: m.user.jobTitle, avatar: avatarUrl(m.user), isAccountManager: m.userId === c.accountManagerId, role: m.role,
      disciplines: m.disciplines.map((d) => ({ id: d.disciplineId, name: d.discipline.name, domain: d.discipline.domain as "social" | "web" | "content" | null })),
    })),
  ].sort((a, b) => Number(b.isAccountManager) - Number(a.isAccountManager));

  // Taken bij deze klant (binnen het eigen takenbereik)
  const taskScope = await taskScopeWhere(me, "taken.bekijken");
  const clientTasks = taskScope ? (await db.task.findMany({ where: { AND: [{ clientId: id, deletedAt: null, parentId: null }, taskScope] }, include: TASK_ROW_INCLUDE, orderBy: TASK_ORDER, take: 200 })).map(toTaskRow) : null;
  const taskOptions = taskScope && can(me, "taken.aanmaken") ? await taskFormOptions(me) : null;
  const projectScope = await projectScopeWhere(me, "projecten.bekijken");
  const clientProjects = projectScope ? await db.project.findMany({
    where: { AND: [{ clientId: id, deletedAt: null }, projectScope] }, orderBy: [{ createdAt: "desc" }],
    include: { phases: { select: { status: true, name: true }, orderBy: { sortOrder: "asc" } }, tasks: { where: { deletedAt: null, parentId: null }, select: { status: true } }, lead: { select: { name: true } } },
  }) : null;
  // Sales: kansen en offertes bij deze klant (binnen het eigen salesbereik)
  const canSales = can(me, "sales.bekijken"), canQuotes = can(me, "offertes.bekijken");
  const [clientLeads, clientQuotes, leadOptions] = await Promise.all([
    canSales ? listLeads(me, { clientId: id }) : Promise.resolve(null),
    canQuotes ? listQuotes(me, { clientId: id }) : Promise.resolve(null),
    can(me, "sales.aanmaken") ? leadFormOptions(me) : Promise.resolve(null),
  ]);
  const [clientHostingRows, hostingOptions] = await Promise.all([
    can(me, "hosting.bekijken") ? clientHosting(me, id) : Promise.resolve(null),
    can(me, "hosting.aanmaken") ? hostingFormOptions(me) : Promise.resolve(null),
  ]);
  const [clientContracts, clientOnboardings, clientReportRows] = await Promise.all([
    can(me, "contracten.bekijken") ? listContracts(me, { clientId: id, status: "alle" }) : Promise.resolve(null),
    can(me, "onboarding.bekijken") ? listOnboardings(me, { clientId: id, status: "alle" }) : Promise.resolve(null),
    can(me, "rapportages.bekijken") ? clientReports(me, id) : Promise.resolve(null),
  ]);
  const lastContact = c.notes.filter((n) => NOTE_TYPES[n.type].contact).sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0] ?? null;
  const primary = c.contacts.find((x) => x.isPrimary) ?? null;
  const signals = healthSignals({ status: c.status, lastContactAt: lastContact?.occurredAt ?? null, hasPrimaryContact: !!primary, hasAccountManager: !!c.accountManagerId });
  const st = CLIENT_STATUS[c.status];
  const address = [c.addressLine, [c.postalCode, c.city].filter(Boolean).join(" "), c.country !== "Nederland" ? c.country : null].filter(Boolean).join(", ");

  const values = {
    id: c.id, name: c.name, legalName: c.legalName, industry: c.industry, kvkNumber: c.kvkNumber, vatNumber: c.vatNumber, website: c.website,
    phone: c.phone, email: c.email, addressLine: c.addressLine, postalCode: c.postalCode, city: c.city, country: c.country, status: c.status,
    accountManagerId: c.accountManagerId, startDate: c.startDate?.toISOString().slice(0, 10) ?? null,
    source: c.source, tags: c.tags, internalNotes: c.internalNotes,
  };
  const contacts = c.contacts.map((x) => ({
    id: x.id, firstName: x.firstName, lastName: x.lastName, jobTitle: x.jobTitle, email: x.email, phone: x.phone, responsibilities: x.responsibilities,
    preferredChannel: x.preferredChannel, decisionAuthority: x.decisionAuthority, isPrimary: x.isPrimary, isFinancial: x.isFinancial,
    isMarketing: x.isMarketing, canApprove: x.canApprove, notes: x.notes,
  }));
  const notes = c.notes.map((n) => ({
    id: n.id, type: n.type, body: n.body, occurredAt: n.occurredAt.toISOString(), pinned: n.pinned,
    author: n.author ? { id: n.author.id, name: n.author.name, avatar: avatarUrl(n.author) } : null,
    contact: n.contact ? `${n.contact.firstName} ${n.contact.lastName}`.trim() : null,
  }));

  const overview = (
    <div className="grid gap-5 xl:grid-cols-3">
      <div className="space-y-5 xl:col-span-2">
        <Card>
          <CardHeader title="Samenvatting" />
          <dl className="divide-y divide-border px-5 pb-3">
            <Row label="Primaire contactpersoon">{primary ? <span>{`${primary.firstName} ${primary.lastName}`.trim()}{primary.jobTitle && <span className="text-muted"> · {primary.jobTitle}</span>}{primary.email && <> · <a className="text-accent hover:underline" href={`mailto:${primary.email}`}>{primary.email}</a></>}</span> : null}</Row>
            <Row label="Klant sinds">{c.startDate ? formatDate(c.startDate) : null}</Row>
            <Row label="Herkomst">{c.source}</Row>
            <Row label="Tags">{c.tags.length ? <span className="flex flex-wrap gap-1">{c.tags.map((t) => <Link key={t} href={`/klanten?tag=${encodeURIComponent(t)}`}><Badge>{t}</Badge></Link>)}</span> : null}</Row>
            <Row label="Interne opmerkingen">{c.internalNotes ? <span className="whitespace-pre-line">{c.internalNotes}</span> : null}</Row>
          </dl>
        </Card>
        <TeamPanel clientId={c.id} canAssign={canAssign} team={team} staff={staff} disciplines={disciplineOptions} />
        <Card>
          <CardHeader title="Recente activiteit" description="De laatste gebeurtenissen uit het klantlogboek." />
          <EventList events={c.events.slice(0, 6)} />
        </Card>
      </div>
      <HealthPanel clientId={c.id} canEdit={canEdit} health={c.health} reason={c.healthReason}
        updated={c.healthUpdatedAt ? { at: c.healthUpdatedAt.toISOString(), by: c.healthUpdatedBy?.name ?? null } : null} signals={signals} />
    </div>
  );

  const company = (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Bedrijfsgegevens" />
        <dl className="divide-y divide-border px-5 pb-3">
          <Row label="Bedrijfsnaam">{c.name}</Row>
          <Row label="Statutaire naam">{c.legalName}</Row>
          <Row label="Klantnummer"><span className="tabular">{formatClientNumber(c.number)}</span></Row>
          <Row label="Branche">{c.industry}</Row>
          <Row label="KvK-nummer">{c.kvkNumber && <span className="tabular">{c.kvkNumber}</span>}</Row>
          <Row label="Btw-nummer">{c.vatNumber && <span className="tabular">{c.vatNumber}</span>}</Row>
          <Row label="Adres">{address || null}</Row>
          <Row label="Website">{c.website && <a className="text-accent hover:underline" href={c.website} target="_blank" rel="noopener noreferrer">{c.website.replace(/^https?:\/\//, "")}</a>}</Row>
          <Row label="Telefoon">{c.phone && <a className="text-accent hover:underline" href={`tel:${c.phone.replace(/\s/g, "")}`}>{c.phone}</a>}</Row>
          <Row label="E-mail">{c.email && <a className="text-accent hover:underline" href={`mailto:${c.email}`}>{c.email}</a>}</Row>
        </dl>
        <div className="border-t border-border px-5 py-4">
          <p className="mb-2 text-[12.5px] font-medium text-muted">Logo (voor rapportages)</p>
          <ClientLogoUploader clientId={c.id} canEdit={canEdit} src={c.logoUpdatedAt ? `/api/klantlogo/${c.id}?v=${c.logoUpdatedAt.getTime()}` : null} />
        </div>
      </Card>
      <div className="space-y-5">
        <LocationsPanel clientId={c.id} canEdit={canEdit} locations={c.locations.map((l) => ({ id: l.id, name: l.name, addressLine: l.addressLine, postalCode: l.postalCode, city: l.city, phone: l.phone }))} />
        <WebsitesPanel clientId={c.id} canEdit={canEdit} workplace={can(me, "webdesign.bekijken")} websites={c.websites.map((w) => ({ id: w.id, url: w.url, label: w.label, status: w.status }))} />
      </div>
    </div>
  );

  return (
    <>
      <PageHeader title={c.name} breadcrumbs={[{ label: "Klanten", href: "/klanten" }, { label: c.name }]}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular">{formatClientNumber(c.number)}</span>
            <Badge tone={st.tone}>{st.label}</Badge>
            {c.health && <Badge dot tone={CLIENT_HEALTH[c.health].tone}>{CLIENT_HEALTH[c.health].label}</Badge>}
            {c.city && <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" />{c.city}</span>}
            {c.website && <a href={c.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-accent"><Globe className="size-3.5" />{c.website.replace(/^https?:\/\//, "")}</a>}
            {c.phone && <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 hover:text-accent"><Phone className="size-3.5" />{c.phone}</a>}
            {c.email && <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 hover:text-accent"><Mail className="size-3.5" />{c.email}</a>}
          </span>
        }
        actions={<div className="flex flex-wrap gap-2">
          {can(me, "uren.aanmaken") && <LogTimeButton options={await timeFormOptions(me)} defaults={{ clientId: c.id }} />}
          {(canEdit || canDelete) && <ClientActions values={values} staff={staff} canEdit={canEdit} canDelete={canDelete} canAssign={canAssign} meId={me.id} />}
        </div>} />
      <Tabs items={[
        { key: "overzicht", label: "Overzicht", content: overview },
        { key: "bedrijf", label: "Bedrijfsgegevens", content: company },
        { key: "contactpersonen", label: "Contactpersonen", count: contacts.length, content: <ContactsPanel clientId={c.id} canEdit={canEdit} contacts={contacts} /> },
        ...(clientProjects ? [{ key: "projecten", label: "Projecten", count: clientProjects.filter((x) => !PROJECT_CLOSED.includes(x.status)).length, content: (
          <Card>
            <CardHeader title="Projecten bij deze klant" actions={can(me, "projecten.aanmaken") ? <Link href={`/projecten?nieuw=1&voorKlant=${c.id}`} className="text-[13px] text-accent hover:underline">Nieuw project</Link> : undefined} />
            {clientProjects.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen projecten.</p> : (
              <ul className="divide-y divide-border border-t border-border" aria-label="Projecten bij deze klant">
                {clientProjects.map((x) => {
                  const pr = projectProgress(x.tasks, x.phases);
                  const cur = x.phases.find((f) => f.status === "ACTIVE");
                  return (
                    <li key={x.id}><Link href={`/projecten/${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{x.name}</span><span className="block text-xs text-muted">{formatProjectNumber(x.number)}{cur ? ` · ${cur.name}` : ""}{x.lead ? ` · ${x.lead.name}` : ""}</span></span>
                      <span className="tabular text-xs text-muted">{pr}%</span>
                      <Badge tone={PROJECT_STATUS[x.status].tone}>{PROJECT_STATUS[x.status].label}</Badge>
                    </Link></li>
                  );
                })}
              </ul>
            )}
          </Card>
        ) }] : []),
        ...(clientTasks ? [{ key: "taken", label: "Taken", count: clientTasks.filter((t) => t.status !== "DONE" && t.status !== "CANCELLED").length, content: <ClientTasks clientId={c.id} tasks={clientTasks} today={isoDay(todayAmsterdam())} options={taskOptions} /> }] : []),
        ...(clientLeads || clientQuotes ? [{ key: "sales", label: "Sales", count: (clientLeads?.filter((l) => !l.closed).length ?? 0) + (clientQuotes?.filter((q) => ["SENT", "VIEWED"].includes(q.status)).length ?? 0), content: (
          <div className="space-y-6">
            {clientLeads && <Card>
              <CardHeader title="Kansen" description="Commerciële kansen en leads die aan deze klant gekoppeld zijn."
                actions={leadOptions ? <NewLeadButton options={leadOptions} defaults={{ kind: "OPPORTUNITY", clientId: c.id }} label="Kans signaleren" variant="secondary" /> : undefined} />
              {clientLeads.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen kansen.</p> : (
                <ul className="divide-y divide-border border-t border-border" aria-label="Kansen bij deze klant">
                  {clientLeads.map((l) => (
                    <li key={l.id}><Link href={`/sales/leads/${l.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{l.title}</span><span className="block text-xs text-muted">{leadCode(l.number)}{l.opportunityType ? ` · ${l.opportunityType}` : ""}{l.owner ? ` · ${l.owner.name}` : ""}</span></span>
                      {l.valueCents !== null && <span className="tabular text-xs text-muted">{formatCents(l.valueCents, { rounded: true })}</span>}
                      <Badge tone={l.stage.kind === "WON" ? "success" : l.stage.kind === "LOST" ? "neutral" : "accent"}>{l.stage.name}</Badge>
                    </Link></li>
                  ))}
                </ul>
              )}
            </Card>}
            {clientQuotes && <Card>
              <CardHeader title="Offertes" actions={can(me, "offertes.aanmaken") ? <Link href={`/sales/offertes/nieuw?klant=${c.id}`} className="text-[13px] text-accent hover:underline">Offerte maken</Link> : undefined} />
              {clientQuotes.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen offertes.</p> : (
                <ul className="divide-y divide-border border-t border-border" aria-label="Offertes bij deze klant">
                  {clientQuotes.map((q) => (
                    <li key={q.id}><Link href={`/sales/offertes/${q.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                      <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{q.title}</span><span className="block text-xs text-muted">{quoteCode(q.number)}{q.version > 1 ? ` · v${q.version}` : ""} · geldig t/m {formatDate(q.validUntil)}</span></span>
                      <span className="tabular text-xs text-muted">{formatCents(q.firstYearCents)}</span>
                      <Badge tone={QUOTE_STATUS[q.status].tone}>{QUOTE_STATUS[q.status].label}</Badge>
                    </Link></li>
                  ))}
                </ul>
              )}
            </Card>}
          </div>
        ) }] : []),
        ...(clientContracts ? [{ key: "contracten", label: "Contracten", count: clientContracts.filter((x) => x.status === "ACTIVE" || x.status === "NOTICE_GIVEN").length, content: (
          <Card>
            <CardHeader title="Contracten" description="Lopende en afgelopen contracten en abonnementen (bedragen excl. btw)."
              actions={can(me, "contracten.aanmaken") ? <Link href={`/sales/contracten/nieuw?klant=${c.id}`} className="text-[13px] text-accent hover:underline">Contract toevoegen</Link> : undefined} />
            {clientContracts.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen contracten.</p> : (
              <ul className="divide-y divide-border border-t border-border" aria-label="Contracten bij deze klant">
                {clientContracts.map((x) => (
                  <li key={x.id}><Link href={`/sales/contracten/${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                    <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{x.title}</span><span className="block text-xs text-muted">{contractCode(x.number)} · {formatDate(x.startDate)} – {x.noticeEffectiveAt ? formatDate(x.noticeEffectiveAt) : x.endDate ? formatDate(x.endDate) : "onbepaalde tijd"}{x.signal ? ` · ${x.signal.kind === "notice" ? "opzeggen uiterlijk" : "loopt af"} ${formatDate(x.signal.date)}` : ""}</span></span>
                    {x.monthlyCents > 0 && <span className="tabular text-xs text-muted">{formatCents(x.monthlyCents)} p/m</span>}
                    <Badge tone={CONTRACT_STATUS[x.status].tone}>{CONTRACT_STATUS[x.status].label}</Badge>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        ) }] : []),
        ...(clientOnboardings ? [{ key: "onboarding", label: "Onboarding", count: clientOnboardings.filter((x) => x.status === "OPEN").length, content: (
          <Card>
            <CardHeader title="Onboarding" description="Wat we van deze klant nodig hebben: gegevens, bestanden en toegang."
              actions={can(me, "onboarding.aanmaken") ? <Link href={`/klanten/onboarding/nieuw?klant=${c.id}`} className="text-[13px] text-accent hover:underline">Onboarding starten</Link> : undefined} />
            {clientOnboardings.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen onboarding.</p> : (
              <ul className="divide-y divide-border border-t border-border" aria-label="Onboardings bij deze klant">
                {clientOnboardings.map((x) => (
                  <li key={x.id}><Link href={`/klanten/onboarding/${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                    <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{x.title}</span><span className="block text-xs text-muted">{x.progress.done} van {x.progress.total} afgerond{x.progress.toReview ? ` · ${x.progress.toReview} te controleren` : ""}{x.blocking && x.status === "OPEN" ? ` · ${x.blocking} blokkerend` : ""}</span></span>
                    <span className="hidden w-32 sm:block"><Progress value={x.progress.percent} label={`Voortgang ${x.title}`} showValue={false} /></span>
                    <Badge tone={ONBOARDING_STATUS[x.status].tone}>{ONBOARDING_STATUS[x.status].label}</Badge>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        ) }] : []),
        ...(clientReportRows ? [{ key: "rapportages", label: "Rapportages", count: clientReportRows.filter((x) => !["SHARED", "ARCHIVED"].includes(x.status)).length, content: (
          <Card>
            <CardHeader title="Rapportages" description="Alle rapportages voor deze klant, ook gedeelde en gearchiveerde."
              actions={can(me, "rapportages.aanmaken") ? <Link href={`/rapportages/nieuw?klant=${c.id}`} className="text-[13px] text-accent hover:underline">Rapportage maken</Link> : undefined} />
            {clientReportRows.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog geen rapportages.</p> : (
              <ul className="divide-y divide-border border-t border-border" aria-label="Rapportages bij deze klant">
                {clientReportRows.map((x) => (
                  <li key={x.id}><Link href={`/rapportages/${x.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2/60">
                    <span className="min-w-0 flex-1"><span className="block text-[13.5px] font-medium">{x.title}</span><span className="block text-xs text-muted">{x.code} · {reportTypeLabel(x.type)} · {x.period}{x.sharedAt ? ` · gedeeld ${formatDate(x.sharedAt)}` : ""}</span></span>
                    <Badge tone={REPORT_STATUS[x.status].tone}>{REPORT_STATUS[x.status].label}</Badge>
                  </Link></li>
                ))}
              </ul>
            )}
          </Card>
        ) }] : []),
        ...(clientHostingRows ? [{ key: "hosting", label: "Hosting & domeinen", count: clientHostingRows.filter((x) => x.status !== "ENDED").length, content: (
          <Card>
            <CardHeader title="Hosting & domeinen" description="Hosting, domeinen, e-mail en licenties van deze klant, met verlengdatum en prijs."
              actions={hostingOptions ? <NewAssetButton options={hostingOptions} defaults={{ clientId: c.id }} variant="ghost" /> : undefined} />
            {clientHostingRows.length === 0 ? <p className="px-5 pb-5 text-sm text-muted">Nog niets vastgelegd.</p> : <HostingList rows={clientHostingRows} finance={canFinance(me)} label="Hosting en domeinen van deze klant" />}
          </Card>
        ) }] : []),
        { key: "communicatie", label: "Communicatie", count: notes.length, content: <NotesPanel clientId={c.id} canEdit={canEdit} canDeleteAny={canDelete} meId={me.id} notes={notes} contacts={contacts.map((x) => ({ id: x.id, name: `${x.firstName} ${x.lastName}`.trim() }))} /> },
        { key: "historie", label: "Historie", content: <Card><CardHeader title="Klantlogboek" description="Alle belangrijke gebeurtenissen, nieuwste eerst." /><EventList events={c.events} /></Card> },
      ]} className="[&>[role=tablist]]:mb-5" />
    </>
  );
}

function EventList({ events }: { events: { id: string; occurredAt: Date; summary: string; actorLabel: string }[] }) {
  if (!events.length) return <p className="px-5 pb-5 text-sm text-muted">Nog geen gebeurtenissen.</p>;
  return (
    <ol className="px-5 pb-4" aria-label="Klantlogboek">
      {events.map((e) => (
        <li key={e.id} className="relative border-l border-border pb-3 pl-4 last:pb-0">
          <span className="absolute -left-[4.5px] top-1.5 size-2 rounded-full bg-border-strong" aria-hidden />
          <p className="text-[13.5px]">{e.summary}</p>
          <p className="text-xs text-muted">{formatDateTime(e.occurredAt)} · {e.actorLabel}</p>
        </li>
      ))}
    </ol>
  );
}
