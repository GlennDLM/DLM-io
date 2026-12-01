"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle, ArrowUpRight, Building2, CalendarDays, Check, Clock, Download, Filter, Globe, Info, Mail, MoreHorizontal,
  Pencil, Phone, Plus, Search, Timer, Trash2, Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge, type Tone } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, StatTile } from "@/components/ui/card";
import { SelectField, TextAreaField, TextField } from "@/components/ui/field";
import { Dropdown, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/dropdown-menu";
import { Modal, SidePanel } from "@/components/ui/modal";
import { Tabs } from "@/components/ui/tabs";
import { Tooltip } from "@/components/ui/tooltip";
import { Checkbox, FilterBar, FilterChip, SearchInput, Segmented, Switch } from "@/components/ui/controls";
import { Avatar, AvatarGroup } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Widget } from "@/components/ui/widget";
import { BarChart, LineChart, Sparkline } from "@/components/ui/chart";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { formatCents, formatDateLong, formatNumber } from "@/lib/format";
import { cn } from "@/lib/cn";
import { DEMO } from "./demo-data";
import { BrandMark, BrandPattern, Wordmark } from "@/components/brand/logo";

/** Dienst → vakgebiedkleur, zoals op deleomedia.nl. */
const DOMAIN: Record<string, Tone> = {
  Marketing: "social", Ads: "social", Social: "social",
  Web: "web", Hosting: "web", SEO: "web", AI: "web",
  Content: "content", Vormgeving: "content", Drone: "content", Fotografie: "content",
};
const DomainBadge = ({ name }: { name: string }) => <Badge tone={DOMAIN[name] ?? "neutral"}>{name}</Badge>;

const eur = (v: number) => formatCents(v * 100, { rounded: true });
const uur = (v: number) => `${formatNumber(v)} u`;

function DemoBanner() {
  return (
    <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-warning/30 bg-warning-soft px-4 py-3 text-[13px] text-warning">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p><strong className="font-semibold">Ontwerpvoorbeeld met fictieve gegevens.</strong> Deze pagina is alleen zichtbaar in de ontwikkel- en testomgeving. Knoppen in de ontwerpen slaan niets op.</p>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</h3>
      {children}
    </section>
  );
}

/* ───────────── Componenten ───────────── */
function ComponentsTab() {
  const toast = useToast();
  const [modal, setModal] = useState(false);
  const [panel, setPanel] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [sw, setSw] = useState(true);
  const [seg, setSeg] = useState<"lijst" | "kanban" | "kalender">("lijst");

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card><CardBody className="space-y-6">
        <Section title="Knoppen">
          <div className="flex flex-wrap gap-2">
            <Button>Primair</Button><Button variant="secondary">Secundair</Button><Button variant="ghost">Subtiel</Button>
            <Button variant="danger">Verwijderen</Button><Button loading>Opslaan</Button><Button disabled>Uitgeschakeld</Button>
            <Button size="sm"><Plus className="size-4" />Klein</Button>
          </div>
        </Section>
        <Section title="Statuslabels">
          <div className="flex flex-wrap gap-2">
            <Badge>Concept</Badge><Badge tone="accent">In behandeling</Badge><Badge tone="success" dot>Goedgekeurd</Badge>
            <Badge tone="warning" dot>Wacht op klant</Badge><Badge tone="danger" dot>Over deadline</Badge>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Badge tone="social">Social & advertising</Badge><Badge tone="web">Web, AI & performance</Badge><Badge tone="content">Content & branding</Badge>
          </div>
        </Section>
        <Section title="Dropdown, tooltip en avatars">
          <div className="flex flex-wrap items-center gap-3">
            <Dropdown label="Acties" align="start" trigger={({ toggle, open }) => <Button variant="secondary" onClick={toggle} aria-expanded={open}>Acties<MoreHorizontal className="size-4" /></Button>}>
              {(close) => (<>
                <MenuLabel>Klant</MenuLabel>
                <MenuItem icon={Pencil} onSelect={close}>Bewerken</MenuItem>
                <MenuItem icon={Download} onSelect={close}>Exporteren</MenuItem>
                <MenuItem icon={Timer} disabled hint="fase 7">Losse uren</MenuItem>
                <MenuSeparator />
                <MenuItem icon={Trash2} onSelect={() => { close(); setConfirm(true); }}>Verwijderen</MenuItem>
              </>)}
            </Dropdown>
            <Tooltip content="Laatst bijgewerkt 5 minuten geleden"><Button variant="ghost" size="sm" aria-label="Info"><Info className="size-4" /></Button></Tooltip>
            <Avatar name="Serena de Leo" /><AvatarGroup names={DEMO.project.team} />
          </div>
        </Section>
        <Section title="Modals, zijpanelen en meldingen">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setModal(true)}>Modal openen</Button>
            <Button variant="secondary" onClick={() => setPanel(true)}>Zijpaneel openen</Button>
            <Button variant="secondary" onClick={() => toast("Wijzigingen opgeslagen.")}>Succesmelding</Button>
            <Button variant="secondary" onClick={() => toast("Opslaan is mislukt. Probeer het opnieuw.", "error")}>Foutmelding</Button>
          </div>
        </Section>
        <Section title="Filters, zoeken en schakelaars">
          <FilterBar end={<Segmented label="Weergave" value={seg} onChange={setSeg} options={[{ value: "lijst", label: "Lijst" }, { value: "kanban", label: "Kanban" }, { value: "kalender", label: "Kalender" }]} />}>
            <SearchInput placeholder="Zoeken…" className="w-48" />
            <FilterChip active count={12}>Mijn taken</FilterChip><FilterChip>Deze week</FilterChip>
          </FilterBar>
          <div className="max-w-sm space-y-3 pt-1">
            <Switch checked={sw} onChange={setSw} label="E-mailmeldingen" description="Bij toewijzingen en @vermeldingen" />
            <Checkbox label="Declarabel" defaultChecked />
          </div>
        </Section>
      </CardBody></Card>

      <div className="space-y-6">
        <Card><CardBody className="space-y-6">
          <Section title="Formuliervelden">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Bedrijfsnaam" required placeholder="Naam van de klant" />
              <SelectField label="Accountmanager" options={[{ value: "", label: "Kies…" }, { value: "s", label: "Serena de Leo" }]} />
              <TextField label="KvK-nummer" error="Een KvK-nummer bestaat uit 8 cijfers" defaultValue="123" />
              <TextField label="Website" hint="Begin met https://" placeholder="https://" />
            </div>
          </Section>
          <Section title="Voortgang">
            <div className="space-y-3"><Progress label="Websiteprojecten" value={75} /><Progress label="Urenbudget" value={92} tone="warning" /></div>
          </Section>
        </CardBody></Card>
        <Card><CardBody className="space-y-6">
          <Section title="Tabbladen">
            <Tabs items={[
              { key: "a", label: "Overzicht", content: <p className="text-sm text-muted">Tabbladinhoud.</p> },
              { key: "b", label: "Projecten", count: 3, content: <p className="text-sm text-muted">Projecten.</p> },
              { key: "c", label: "Historie", content: <p className="text-sm text-muted">Historie.</p> },
            ]} />
          </Section>
          <Section title="Lege toestand en laadstatus">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-dashed border-border"><EmptyState icon={Search} title="Geen resultaten" description="Pas je filters aan." /></div>
              <div className="space-y-2 p-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-full" /><Skeleton className="h-4 w-5/6" /><Skeleton className="h-20 w-full" /></div>
            </div>
          </Section>
        </CardBody></Card>
      </div>

      <Modal open={modal} onClose={() => setModal(false)} title="Nieuwe contactpersoon" description="Wordt gekoppeld aan Voorbeeldklant B.V."
        footer={<><Button variant="secondary" onClick={() => setModal(false)}>Annuleren</Button><Button onClick={() => { setModal(false); toast("Ontwerpvoorbeeld – niets opgeslagen.", "info"); }}>Toevoegen</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2"><TextField label="Naam" required /><TextField label="Functie" /><TextField label="E-mail" type="email" /><TextField label="Telefoon" type="tel" /></div>
      </Modal>
      <SidePanel open={panel} onClose={() => setPanel(false)} title="Taak: Homepage development" description="Website Voorbeeldklant B.V."
        footer={<Button onClick={() => setPanel(false)}>Sluiten</Button>}>
        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-2"><Badge tone="accent">Mee bezig</Badge><Badge tone="warning">Hoge prioriteit</Badge></div>
          <p className="text-muted">Zijpanelen tonen details zonder de huidige pagina te verlaten.</p>
          <Progress label="Checklist" value={60} />
        </div>
      </SidePanel>
      <ConfirmDialog open={confirm} title="Klant verwijderen?" description="Het dossier gaat naar de prullenbak en kan worden hersteld." confirmLabel="Verwijderen"
        onConfirm={() => { setConfirm(false); toast("Ontwerpvoorbeeld – niets verwijderd.", "info"); }} onCancel={() => setConfirm(false)} />
    </div>
  );
}

/* ───────────── Dashboard ───────────── */
function DashboardTab() {
  const [periode, setPeriode] = useState<"maand" | "kwartaal" | "jaar">("maand");
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-sm text-muted">{formatDateLong(new Date())}</p><h2 className="text-xl font-semibold">Goedemorgen, Serena</h2></div>
        <Segmented label="Periode" value={periode} onChange={setPeriode} options={[{ value: "maand", label: "Maand" }, { value: "kwartaal", label: "Kwartaal" }, { value: "jaar", label: "Jaar" }]} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {DEMO.kpis.map((k) => (
          <StatTile key={k.label} label={k.label} value={k.value}
            sub={<span className="flex items-center justify-between gap-2"><span className={k.up ? "text-success" : "text-muted"}>{k.delta}</span><Sparkline values={k.trend} /></span>} />
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <Widget className="xl:col-span-2" title="Omzetontwikkeling" subtitle="Excl. btw · 2026 · december nog niet afgesloten"
          actions={<Button variant="ghost" size="sm" aria-label="Openen"><ArrowUpRight className="size-4" /></Button>}>
          <LineChart title="Omzet en MRR per maand" labels={DEMO.months} format={eur}
            series={[{ key: "omzet", label: "Totale omzet", values: DEMO.omzet }, { key: "mrr", label: "Terugkerend (MRR)", values: DEMO.mrr }]} />
        </Widget>
        <Widget title="Heeft aandacht nodig" bodyClassName="px-0 pb-1">
          <ul className="divide-y divide-border">
            {DEMO.aandacht.map((a) => (
              <li key={a.text} className="flex gap-3 px-4 py-3">
                <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", { danger: "bg-danger", warning: "bg-warning", accent: "bg-accent" }[a.tone])} aria-hidden />
                <span className="min-w-0"><span className="block text-[13px] font-medium text-text">{a.text}</span><span className="block truncate text-xs text-muted">{a.sub}</span></span>
              </li>
            ))}
          </ul>
        </Widget>
      </div>
      <div className="grid gap-6 lg:grid-cols-2 xl:grid-cols-3">
        <Widget title="Teamcapaciteit deze week" subtitle="Gepland / beschikbaar">
          <div className="space-y-3">
            {DEMO.capaciteit.map((c) => {
              const pct = (c.gepland / c.beschikbaar) * 100;
              return (
                <div key={c.team}>
                  <div className="mb-1 flex justify-between text-[13px]"><span>{c.team}</span><span className={cn("tabular", pct > 100 ? "font-medium text-danger" : "text-muted")}>{c.gepland} / {c.beschikbaar} u</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-2"><div className={cn("h-full rounded-full", pct > 100 ? "bg-danger" : pct > 90 ? "bg-warning" : "bg-[var(--series-1)]")} style={{ width: `${Math.min(100, pct)}%` }} /></div>
                </div>
              );
            })}
          </div>
        </Widget>
        <Widget title="Losse uren & meerwerk" subtitle="Inbox Arshed" actions={<Badge tone="accent">8 nieuw</Badge>} bodyClassName="px-0 pb-1">
          <ul className="divide-y divide-border">
            {DEMO.losseUren.map((l) => (
              <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
                <Avatar name={l.medewerker} size="sm" />
                <span className="min-w-0 flex-1"><span className="block truncate text-[13px]">{l.werk}</span><span className="block truncate text-xs text-muted">{l.klant}</span></span>
                <span className="tabular text-[13px]">{uur(l.uren)}</span>
              </li>
            ))}
          </ul>
        </Widget>
        <Widget title="Nieuwe klanten per maand" subtitle="2026">
          <BarChart title="Nieuwe klanten per maand" labels={DEMO.months.slice(0, 11)} values={[2, 3, 1, 4, 2, 3, 1, 2, 5, 3, 3]} height={180} highlight={8} />
        </Widget>
      </div>
    </div>
  );
}

/* ───────────── Klantkaart ───────────── */
function ClientCardTab() {
  const k = DEMO.klanten[0];
  const reasons = [
    { ok: true, t: "Contact in de afgelopen 14 dagen" },
    { ok: true, t: "Geen openstaande facturen" },
    { ok: false, t: "1 taak over deadline" },
    { ok: true, t: "Doelstelling websiteverkeer gehaald" },
  ];
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-sm font-semibold text-muted">VK</span>
            <div>
              <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{k.naam}</h2><Badge tone="success" dot>Actieve klant</Badge></div>
              <p className="mt-0.5 text-[13px] text-muted">Klant sinds januari 2025 · {k.branche} · Klantnummer K-0042</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{k.diensten.map((d) => <DomainBadge key={d} name={d} />)}</div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm"><Mail className="size-4" />E-mail</Button>
            <Button size="sm"><Plus className="size-4" />Nieuw</Button>
          </div>
        </div>
        <div className="px-5 pb-1">
          <Tabs items={[
            { key: "overzicht", label: "Overzicht", content: (
              <div className="grid gap-6 pb-5 lg:grid-cols-3">
                <div className="grid grid-cols-2 gap-3 lg:col-span-2">
                  <StatTile label="Maandwaarde" value="€ 1.250" /><StatTile label="Jaarwaarde" value="€ 15.000" />
                  <StatTile label="Actieve projecten" value="3" /><StatTile label="Openstaande taken" value="8" sub="1 over deadline" />
                </div>
                <div className="rounded-lg border border-border p-4">
                  <div className="mb-2 flex items-center justify-between"><p className="text-[13px] font-semibold">Klantgezondheid</p><Badge tone="success" dot>Goed</Badge></div>
                  <ul className="space-y-1.5 text-[13px]">
                    {reasons.map((r) => (
                      <li key={r.t} className="flex items-start gap-2">
                        {r.ok ? <Check className="mt-0.5 size-3.5 text-success" aria-label="in orde" /> : <AlertTriangle className="mt-0.5 size-3.5 text-warning" aria-label="aandachtspunt" />}
                        <span className="text-muted">{r.t}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="lg:col-span-3">
                  <p className="mb-2 text-[13px] font-semibold">Verantwoordelijk team</p>
                  <div className="flex flex-wrap gap-4">
                    {[["Serena de Leo", "Accountmanager"], ["Glenn Mulder", "Webdesign"], ["Remke Huisman", "Online marketing"], ["Dean Vermaas", "Advertising"]].map(([n, r]) => (
                      <div key={n} className="flex items-center gap-2"><Avatar name={n} size="sm" /><span className="text-[13px]"><span className="block">{n}</span><span className="block text-xs text-muted">{r}</span></span></div>
                    ))}
                  </div>
                </div>
              </div>
            ) },
            { key: "contact", label: "Contactpersonen", count: 3, content: (
              <ul className="grid gap-3 pb-5 sm:grid-cols-2 lg:grid-cols-3">
                {[["Marieke Jansen", "Directeur", "Primair · mag goedkeuren"], ["Tom Bakker", "Marketing", "Marketingcontact"], ["Ilse de Vries", "Administratie", "Financieel contact"]].map(([n, f, r]) => (
                  <li key={n} className="rounded-lg border border-border p-4">
                    <div className="flex items-center gap-3"><Avatar name={n} /><div><p className="text-sm font-medium">{n}</p><p className="text-xs text-muted">{f}</p></div></div>
                    <p className="mt-3 text-xs text-muted">{r}</p>
                    <div className="mt-2 flex gap-3 text-[13px] text-accent"><span className="flex items-center gap-1"><Mail className="size-3.5" />E-mail</span><span className="flex items-center gap-1"><Phone className="size-3.5" />Bellen</span></div>
                  </li>
                ))}
              </ul>
            ) },
            { key: "projecten", label: "Projecten", count: 3, content: <p className="pb-5 text-sm text-muted">Projectenlijst – zie ontwerp Projectpagina.</p> },
            { key: "uren", label: "Uren", content: <p className="pb-5 text-sm text-muted">Urenoverzicht per maand en per medewerker.</p> },
            { key: "rapportages", label: "Rapportages", count: 11, content: <p className="pb-5 text-sm text-muted">Rapportagearchief per maand, kwartaal en jaar.</p> },
            { key: "historie", label: "Historie", content: (
              <ol className="relative space-y-4 border-l border-border pb-5 pl-5">
                {[["Vandaag 10:12", "Rapportage november gedeeld met klant", "Rianne Schaper"], ["Gisteren", "Losse uren ingediend (1,5 u)", "Glenn Mulder"], ["24-11-2026", "Telefonisch contact – wensen nieuwe landingspagina", "Serena de Leo"], ["12-11-2026", "Offerte OFF-2026-0118 geaccepteerd", "Systeem"]].map(([d, t, w]) => (
                  <li key={t} className="relative"><span className="absolute -left-[25px] top-1.5 size-2 rounded-full border-2 border-surface bg-accent" /><p className="text-[13px]">{t}</p><p className="text-xs text-muted">{d} · {w}</p></li>
                ))}
              </ol>
            ) },
          ]} />
        </div>
      </Card>
    </div>
  );
}

/* ───────────── Tabel & filters ───────────── */
function TableTab() {
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"alle" | "mrr" | "aandacht">("alle");
  const rows = useMemo(() => DEMO.klanten.filter((k) =>
    k.naam.toLowerCase().includes(q.toLowerCase()) &&
    (filter === "alle" || (filter === "mrr" ? k.mrr > 0 : k.gezondheid !== "Goed"))), [q, filter]);
  const tone: Record<string, Tone> = { Goed: "success", Aandacht: "warning", Risico: "danger" };
  return (
    <Card>
      <CardHeader title="Klanten" description={`${rows.length} van ${DEMO.klanten.length} klanten`} actions={<><Button variant="secondary" size="sm"><Download className="size-4" />Exporteren</Button><Button size="sm"><Plus className="size-4" />Klant</Button></>} />
      <div className="border-b border-border px-5 py-3">
        <FilterBar end={<Button variant="ghost" size="sm"><Filter className="size-4" />Meer filters</Button>}>
          <SearchInput placeholder="Zoek op naam…" value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ("")} className="w-full sm:w-56" />
          <FilterChip active={filter === "alle"} onClick={() => setFilter("alle")} count={DEMO.klanten.length}>Alle</FilterChip>
          <FilterChip active={filter === "mrr"} onClick={() => setFilter("mrr")}>Met abonnement</FilterChip>
          <FilterChip active={filter === "aandacht"} onClick={() => setFilter("aandacht")}>Aandacht nodig</FilterChip>
        </FilterBar>
      </div>
      <DataTable rows={rows} rowKey={(r) => r.id} caption="Klanten"
        empty={<EmptyState icon={Building2} title="Geen klanten gevonden" description="Pas je zoekopdracht of filters aan." action={<Button variant="secondary" size="sm" onClick={() => { setQ(""); setFilter("alle"); }}>Filters wissen</Button>} />}
        columns={[
          { key: "naam", header: "Klant", cell: (r) => <span><span className="block font-medium">{r.naam}</span><span className="block text-xs text-muted">{r.branche}</span></span> },
          { key: "diensten", header: "Diensten", hideOnMobile: true, cell: (r) => <span className="flex flex-wrap gap-1">{r.diensten.map((d) => <DomainBadge key={d} name={d} />)}</span> },
          { key: "manager", header: "Accountmanager", hideOnMobile: true, cell: (r) => <span className="flex items-center gap-2"><Avatar name={r.manager} size="sm" />{r.manager}</span> },
          { key: "mrr", header: "Maandwaarde", align: "right", cell: (r) => r.mrr ? formatCents(r.mrr) : <span className="text-subtle">–</span> },
          { key: "gez", header: "Gezondheid", cell: (r) => <Badge tone={tone[r.gezondheid]} dot>{r.gezondheid}</Badge> },
        ]} />
    </Card>
  );
}

/* ───────────── Formulier ───────────── */
function FormTab() {
  const toast = useToast();
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader title="Losse uren registreren" description="Komt na indienen automatisch bij Arshed ter beoordeling." />
        <CardBody>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); toast("Ontwerpvoorbeeld – niets opgeslagen.", "info"); }}>
            <SelectField label="Klant" required options={[{ value: "", label: "Kies een klant…" }, ...DEMO.klanten.map((k) => ({ value: k.id, label: k.naam })), { value: "none", label: "Nog niet bekend (later indelen)" }]} />
            <TextField label="Datum" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} />
            <TextAreaField label="Uitgevoerde werkzaamheden" required containerClassName="sm:col-span-2" placeholder="Wat heb je gedaan?" />
            <TextField label="Aantal uren" required inputMode="decimal" placeholder="1,5" hint="In kwartieren, bijv. 0,25" />
            <SelectField label="Reden" options={[{ value: "extra", label: "Extra verzoek buiten afspraak" }, { value: "klein", label: "Kleine aanpassing" }, { value: "spoed", label: "Spoedwerk" }, { value: "anders", label: "Anders" }]} />
            <SelectField label="Prijsafspraak vooraf?" options={[{ value: "nee", label: "Nee" }, { value: "ja", label: "Ja" }]} />
            <TextField label="Project of supportverzoek" placeholder="Optioneel" />
            <TextAreaField label="Opmerkingen" rows={2} containerClassName="sm:col-span-2" />
            <div className="flex justify-end gap-2 border-t border-border pt-4 sm:col-span-2"><Button variant="secondary">Annuleren</Button><Button type="submit">Indienen</Button></div>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Statusverloop" />
        <CardBody>
          <ol className="space-y-3 text-[13px]">
            {["Ingediend", "Ter beoordeling bij Arshed", "Goedgekeurd", "Klaar voor facturatie", "Gefactureerd", "Betaald"].map((s, i) => (
              <li key={s} className="flex items-center gap-2.5">
                <span className={cn("flex size-5 items-center justify-center rounded-full text-[11px] font-semibold", i < 2 ? "bg-accent text-accent-fg" : "bg-surface-2 text-muted")}>{i + 1}</span>{s}
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-muted">Alternatief: aanvullende informatie nodig · binnen contract · niet-declarabel · afgewezen.</p>
        </CardBody>
      </Card>
    </div>
  );
}

/* ───────────── Projectpagina ───────────── */
function ProjectTab() {
  const p = DEMO.project;
  const urenPct = (p.urenGeregistreerd / p.urenBudget) * 100;
  return (
    <div className="space-y-6">
      <Card>
        <div className="flex flex-col gap-4 p-5 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="text-[13px] text-muted">{p.klant} · PRJ-2026-031</p>
            <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold">{p.naam}</h2><Badge tone="accent">Development</Badge></div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
              <span className="flex items-center gap-1.5"><Users className="size-4" />Projectleider {p.leider}</span>
              <span className="flex items-center gap-1.5"><CalendarDays className="size-4" />Deadline {formatDateLong(p.deadline)}</span>
              <span className="flex items-center gap-1.5"><Globe className="size-4" />Website · Fotografie · Vormgeving · Marketing</span>
            </div>
          </div>
          <AvatarGroup names={p.team} max={5} />
        </div>
        <div className="border-t border-border px-5 py-4">
          <ol className="grid grid-cols-5 gap-2" aria-label="Projectfases">
            {p.fases.map((f) => (
              <li key={f.naam}>
                <div className={cn("h-1.5 rounded-full", f.status === "klaar" ? "bg-accent" : f.status === "actief" ? "bg-accent/50" : "bg-surface-2")} />
                <p className={cn("mt-1.5 truncate text-xs", f.status === "actief" ? "font-medium text-text" : "text-muted")}>{f.naam}</p>
              </li>
            ))}
          </ol>
        </div>
      </Card>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,1fr)]">
        <div className="grid gap-4 md:grid-cols-3">
          {Object.entries(p.taken).map(([col, items]) => (
            <div key={col} className="rounded-lg bg-surface-2/60 p-2">
              <p className="flex items-center justify-between px-1.5 pb-2 pt-1 text-[12.5px] font-semibold text-muted">{col}<span className="tabular font-normal">{items.length}</span></p>
              <ul className="space-y-2">
                {items.map((t) => (
                  <li key={t.t} className="rounded-md border border-border bg-surface p-3 shadow-[0_1px_0_rgba(0,0,0,0.02)]">
                    <p className="text-[13px] font-medium">{t.t}</p>
                    <div className="mt-2 flex items-center justify-between"><Badge tone={({ Webdesign: "web", Vormgeving: "content", Fotografie: "content" } as Record<string, Tone>)[t.tag] ?? "neutral"}>{t.tag}</Badge><Avatar name={t.who} size="sm" /></div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <Widget title="Urenbudget">
            <p className="text-2xl font-semibold tabular">{formatNumber(p.urenGeregistreerd)} <span className="text-sm font-normal text-muted">/ {p.urenBudget} u</span></p>
            <div className="mt-2"><Progress label="Verbruikt" value={urenPct} tone={urenPct > 90 ? "warning" : "accent"} /></div>
          </Widget>
          <Widget title="Volgende mijlpaal">
            <p className="flex items-center gap-2 text-[13px]"><Clock className="size-4 text-muted" />Feedbackronde klant · 8 januari 2027</p>
          </Widget>
        </div>
      </div>
    </div>
  );
}

/* ───────────── Huisstijl ───────────── */
const SWATCHES = [
  { name: "Soft Linen", hex: "#F0EEE8", use: "Vlakken, secundaire achtergrond", dark: true },
  { name: "Cotton", hex: "#F9F7F2", use: "Pagina-achtergrond", dark: true },
  { name: "Raspberry", hex: "#871247", use: "Primaire actie, accent" },
  { name: "Berry Crush", hex: "#AA3365", use: "Actief in menu, social & advertising" },
  { name: "Prussian Blue", hex: "#0E1428", use: "Tekst, sidebar" },
  { name: "Dusk Blue", hex: "#384A75", use: "Web & performance" },
  { name: "Burnt Peach", hex: "#E26D5A", use: "Content & branding" },
];
const COMBOS: { bg: string; fg: string; ok: boolean; label: string }[] = [
  { bg: "#E26D5A", fg: "#0E1428", ok: true, label: "Prussian op Peach" },
  { bg: "#0E1428", fg: "#AA3365", ok: true, label: "Berry op Prussian" },
  { bg: "#871247", fg: "#E26D5A", ok: true, label: "Peach op Raspberry" },
  { bg: "#384A75", fg: "#F0EEE8", ok: true, label: "Linen op Dusk" },
  { bg: "#AA3365", fg: "#384A75", ok: false, label: "Dusk op Berry" },
  { bg: "#0E1428", fg: "#871247", ok: false, label: "Raspberry op Prussian" },
  { bg: "#871247", fg: "#0E1428", ok: false, label: "Prussian op Raspberry" },
  { bg: "#384A75", fg: "#871247", ok: false, label: "Raspberry op Dusk" },
];

function BrandTab() {
  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><CardBody className="space-y-5">
          <Section title="Logo">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex h-28 items-center justify-center rounded-lg bg-brand-linen text-brand-prussian"><Wordmark className="w-44" /></div>
              <div className="flex h-28 items-center justify-center rounded-lg bg-brand-raspberry text-brand-linen"><Wordmark className="w-44" /></div>
            </div>
            <p className="text-xs text-muted">Altijd in één kleur. Niet vervormen, niet vet maken en niet in een kader plaatsen.</p>
          </Section>
          <Section title="Beeldmerk">
            <div className="flex flex-wrap gap-3">
              {COMBOS.filter((c) => c.ok).map((c) => (
                <div key={c.label} className="flex size-16 items-center justify-center rounded-md" style={{ background: c.bg, color: c.fg }}><BrandMark className="size-9" /></div>
              ))}
            </div>
          </Section>
        </CardBody></Card>
        <Card><CardBody className="space-y-5">
          <Section title="Typografie – Lufga">
            <p className="text-3xl font-semibold tracking-tight">Lufga Semibold</p>
            <p className="text-2xl font-medium">Lufga Medium</p>
            <p className="text-xl">Lufga Regular</p>
            <p className="text-xs text-muted">Valt automatisch terug op Outfit wanneer Lufga niet beschikbaar is (zie docs/HUISSTIJL.md).</p>
          </Section>
          <Section title="Vormen">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex h-20 w-32 items-end rounded-leaf bg-surface-2 p-3 text-xs text-muted">stijlelement</div>
              <div className="relative h-20 w-32 overflow-hidden rounded-leaf bg-brand-raspberry"><BrandPattern className="text-brand-berry opacity-70" size={420} /></div>
              <Button>Knop</Button>
            </div>
          </Section>
        </CardBody></Card>
      </div>
      <Card><CardBody className="space-y-5">
        <Section title="Kleuren">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
            {SWATCHES.map((c) => (
              <div key={c.hex} className="overflow-hidden rounded-lg border border-border">
                <div className="h-16" style={{ background: c.hex }} />
                <div className="p-2.5"><p className="text-[13px] font-medium">{c.name}</p><p className="font-mono text-[11px] text-muted">{c.hex}</p><p className="mt-1 text-[11px] text-muted">{c.use}</p></div>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Kleurgebruik">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            {COMBOS.map((c) => (
              <div key={c.label}>
                <div className="flex h-16 items-center justify-center rounded-md" style={{ background: c.bg, color: c.fg }}><BrandMark className="size-8" /></div>
                <p className={cn("mt-1 flex items-center gap-1 text-[11.5px]", c.ok ? "text-success" : "text-danger")}>
                  {c.ok ? <Check className="size-3" aria-label="toegestaan" /> : <AlertTriangle className="size-3" aria-label="niet toegestaan" />}{c.label}
                </p>
              </div>
            ))}
          </div>
        </Section>
      </CardBody></Card>
    </div>
  );
}

export function DesignShowcase() {
  return (
    <>
      <DemoBanner />
      <Tabs items={[
        { key: "huisstijl", label: "Huisstijl", content: <BrandTab /> },
        { key: "componenten", label: "Componenten", content: <ComponentsTab /> },
        { key: "dashboard", label: "Dashboard", content: <DashboardTab /> },
        { key: "klantkaart", label: "Klantkaart", content: <ClientCardTab /> },
        { key: "tabel", label: "Tabel & filters", content: <TableTab /> },
        { key: "formulier", label: "Formulier", content: <FormTab /> },
        { key: "project", label: "Projectpagina", content: <ProjectTab /> },
      ]} />
    </>
  );
}
