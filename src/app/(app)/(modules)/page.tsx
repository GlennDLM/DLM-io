import Link from "next/link";
import { ArrowRight, CheckCircle2, CircleDashed, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { Widget } from "@/components/ui/widget";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { BrandMark, BrandPattern } from "@/components/brand/logo";
import { DashboardGrid, type WidgetDef } from "@/components/dashboard/dashboard-grid";
import { NotesWidget } from "@/components/dashboard/notes-widget";
import { db } from "@/lib/db";
import { PHASES } from "@/lib/navigation";
import { iconFor } from "@/lib/icons";
import { formatDate, formatDateLong, formatRelative } from "@/lib/format";
import { can, requireUser } from "@/server/auth/current-user";
import { avatarUrl } from "@/server/team";
import { visibleTools } from "@/server/tools";
import { clientScopeWhere } from "@/server/clients";
import { CLIENT_HEALTH, formatClientNumber } from "@/lib/clients";
import { describeDue, formatTaskNumber, todayAmsterdam } from "@/lib/tasks";
import { PROJECT_CLOSED, formatProjectNumber, projectProgress } from "@/lib/projects";
import { projectScopeWhere } from "@/server/projects";
import { addDays, formatHM, formatHours, weekStart } from "@/lib/hours";
import { canProcessLoose, looseValueCents } from "@/server/loose-hours";
import { formatCents } from "@/lib/format";

export const metadata = { title: "Dashboard" };

const DAY = 86_400_000;

/** Persoonlijk dashboard: alleen widgets met echte gegevens; indeling per gebruiker. */
export default async function DashboardPage() {
  const me = await requireUser();
  const isManager = can(me, "gebruikers.bekijken");
  const now = Date.now();
  const self = await db.user.findUniqueOrThrow({
    where: { id: me.id },
    include: { supervisor: true, department: true, disciplines: true },
  });
  const [colleagues, newcomers, myActivity, sessionCount, tools, teamStats] = await Promise.all([
    self.departmentId ? db.user.findMany({ where: { departmentId: self.departmentId, status: "ACTIVE", id: { not: me.id } }, orderBy: { name: "asc" }, take: 12 }) : Promise.resolve([]),
    db.user.findMany({ where: { status: "ACTIVE", createdAt: { gte: new Date(now - 30 * DAY) }, id: { not: me.id } }, orderBy: { createdAt: "desc" }, take: 6, include: { department: true } }),
    db.auditLog.findMany({ where: { actorId: me.id, NOT: { action: { startsWith: "auth." } } }, orderBy: { occurredAt: "desc" }, take: 8 }),
    db.session.count({ where: { userId: me.id, revokedAt: null, mfaPending: false, expiresAt: { gt: new Date() } } }),
    visibleTools(me),
    isManager ? Promise.all([
      db.user.groupBy({ by: ["status"], _count: true }),
      db.user.count({ where: { status: "ACTIVE", totpEnabledAt: null } }),
      db.user.findMany({ where: { status: { in: ["ACTIVE", "INVITED", "PREPARED"] }, accessEndsAt: { gte: new Date(), lte: new Date(now + 30 * DAY) } }, orderBy: { accessEndsAt: "asc" }, take: 5 }),
    ]) : Promise.resolve(null),
  ]);

  // Klanten: waar ik accountmanager of betrokken ben, plus klanten binnen mijn bereik die aandacht vragen.
  const clientScope = await clientScopeWhere(me, "klanten.bekijken");
  const clientData = clientScope ? await Promise.all([
    db.client.findMany({
      where: { deletedAt: null, OR: [{ accountManagerId: me.id }, { members: { some: { userId: me.id } } }] },
      orderBy: { name: "asc" }, take: 8, select: { id: true, name: true, number: true, health: true, accountManagerId: true },
    }),
    db.client.findMany({
      where: { AND: [{ deletedAt: null, health: { in: ["ATTENTION", "RISK"] } }, clientScope] },
      orderBy: [{ health: "desc" }, { healthUpdatedAt: "desc" }], take: 5, select: { id: true, name: true, health: true, healthReason: true },
    }),
  ]) : null;

  // Mijn taken: open, eerst te laat/vandaag
  const taskToday = todayAmsterdam();
  const myTasks = can(me, "taken.bekijken") ? await db.task.findMany({
    where: { assigneeId: me.id, deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] } },
    orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { priority: "desc" }, { createdAt: "desc" }], take: 6,
    select: { id: true, number: true, title: true, dueDate: true, client: { select: { name: true } } },
  }) : null;
  const myTaskCount = myTasks ? await db.task.count({ where: { assigneeId: me.id, deletedAt: null, status: { notIn: ["DONE", "CANCELLED"] } } }) : 0;

  // Mijn projecten: waar ik projectleider of teamlid ben
  const myProjects = (await projectScopeWhere(me, "projecten.bekijken")) ? await db.project.findMany({
    where: { deletedAt: null, status: { notIn: PROJECT_CLOSED }, OR: [{ leadId: me.id }, { members: { some: { userId: me.id } } }] },
    orderBy: [{ deadline: { sort: "asc", nulls: "last" } }], take: 5,
    include: { phases: { select: { status: true, name: true }, orderBy: { sortOrder: "asc" } }, tasks: { where: { deletedAt: null, parentId: null }, select: { status: true } }, client: { select: { name: true } } },
  }) : null;

  // Uren deze week en (voor Arshed) losse uren
  const wk = weekStart(todayAmsterdam());
  const myWeek = can(me, "uren.bekijken") ? await db.timeEntry.aggregate({ where: { userId: me.id, date: { gte: wk, lt: addDays(wk, 7) } }, _sum: { minutes: true } }) : null;
  const looseOpen = canProcessLoose(me) ? await Promise.all([
    db.looseHours.count({ where: { status: { in: ["SUBMITTED", "IN_REVIEW"] } } }),
    db.looseHours.count({ where: { status: "INFO_NEEDED" } }),
    db.looseHours.findMany({ where: { status: "APPROVED" }, select: { minutes: true, billableMinutes: true, rateCents: true, discountPercent: true } }),
  ]) : null;

  const hour = Number(new Intl.DateTimeFormat("nl-NL", { timeZone: "Europe/Amsterdam", hour: "numeric" }).format(new Date()));
  const greeting = hour < 12 ? "Goedemorgen" : hour < 18 ? "Goedemiddag" : "Goedenavond";
  const done = PHASES.filter((p) => p.done).length;
  const next = PHASES.find((p) => !p.done);
  const link = (href: string, label: string) => <Link href={href} className="inline-flex items-center gap-1 text-[13px] text-accent hover:underline">{label}<ArrowRight className="size-3.5" /></Link>;
  const person = (u: { id: string; name: string; avatarUpdatedAt: Date | null; jobTitle?: string | null }, sub?: string | null) => (
    <Link href={`/team/${u.id}`} className="flex items-center gap-2.5 rounded-md p-1 hover:bg-surface-2">
      <Avatar name={u.name} src={avatarUrl(u)} />
      <span className="min-w-0"><span className="block truncate text-sm">{u.name}</span>{(sub ?? u.jobTitle) && <span className="block truncate text-xs text-muted">{sub ?? u.jobTitle}</span>}</span>
    </Link>
  );

  const checks = [
    { ok: !!self.avatarUpdatedAt, label: "Profielfoto", href: "/account" },
    { ok: !!self.phone, label: "Telefoonnummer", href: "/account" },
    { ok: me.totpEnabled, label: "Tweestapsverificatie", href: "/account/tweestapsverificatie" },
    { ok: self.disciplines.length > 0, label: "Vakgebieden (via beheerder)", href: `/team/${me.id}` },
  ];
  const pct = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);

  const widgets: WidgetDef[] = [
    {
      key: "profiel", title: "Mijn profiel", description: "Wat er nog aan je profiel ontbreekt",
      node: (
        <Widget title="Mijn profiel" subtitle={`${pct}% compleet`} actions={link(`/team/${me.id}`, "Bekijken")}>
          <Progress label="Profiel" value={pct} showValue={false} />
          <ul className="mt-3 space-y-1.5">
            {checks.map((c) => (
              <li key={c.label} className="flex items-center gap-2 text-sm">
                {c.ok ? <CheckCircle2 className="size-4 text-success" aria-label="in orde" /> : <CircleDashed className="size-4 text-subtle" aria-label="ontbreekt" />}
                {c.ok ? <span>{c.label}</span> : <Link href={c.href} className="text-accent hover:underline">{c.label} toevoegen</Link>}
              </li>
            ))}
          </ul>
        </Widget>
      ),
    },
    {
      key: "team", title: "Mijn team", description: "Afdelingsgenoten (en eventueel je begeleider)",
      node: (
        <Widget title="Mijn team" subtitle={self.department?.name ?? "Geen afdeling"} actions={link("/team", "Iedereen")}>
          <div className="space-y-3">
            {self.supervisor && (
              <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">Begeleider</p>{person(self.supervisor)}</div>
            )}
            {colleagues.length > 0 ? (
              <div><p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">Afdelingsgenoten</p><div className="grid gap-1 sm:grid-cols-2">{colleagues.map((c) => <div key={c.id}>{person(c)}</div>)}</div></div>
            ) : <p className="text-sm text-muted">{self.department ? "Nog geen andere collega's in je afdeling." : "Nog geen afdeling gekoppeld."}</p>}
          </div>
        </Widget>
      ),
    },
    {
      key: "notities", title: "Persoonlijke notities", description: "Alleen voor jou zichtbaar, automatisch opgeslagen",
      node: <Widget title="Persoonlijke notities" subtitle="Alleen zichtbaar voor jou"><NotesWidget initial={self.personalNotes ?? ""} /></Widget>,
    },
    {
      key: "beveiliging", title: "Beveiliging", description: "Tweestapsverificatie en ingelogde apparaten",
      node: (
        <Widget title="Beveiliging" actions={link("/account", "Mijn account")}>
          <p className="flex items-center gap-2 text-sm">
            {me.totpEnabled ? <ShieldCheck className="size-4 text-success" /> : <ShieldAlert className="size-4 text-warning" />}
            {me.totpEnabled ? "Tweestapsverificatie staat aan" : <Link href="/account/tweestapsverificatie" className="text-accent hover:underline">Tweestapsverificatie instellen</Link>}
          </p>
          <p className="mt-2 text-sm text-muted">{sessionCount} ingelogd(e) apparaat/apparaten{self.lastLoginAt ? ` · laatst ingelogd ${formatRelative(self.lastLoginAt)}` : ""}</p>
        </Widget>
      ),
    },
    {
      key: "activiteit", title: "Mijn recente activiteit", description: "Wijzigingen die je zelf hebt gedaan",
      node: (
        <Widget title="Mijn recente activiteit" bodyClassName="px-0 pb-1">
          {myActivity.length ? (
            <ul className="divide-y divide-border">
              {myActivity.map((a) => <li key={a.id} className="px-4 py-2 text-sm"><span className="block">{a.summary}</span><span className="text-xs text-muted">{formatRelative(a.occurredAt)}</span></li>)}
            </ul>
          ) : <p className="px-4 pb-3 text-sm text-muted">Nog geen activiteit.</p>}
        </Widget>
      ),
    },
    {
      key: "nieuw", title: "Nieuwe collega's", description: "Wie de afgelopen 30 dagen is begonnen",
      node: (
        <Widget title="Nieuwe collega's" subtitle="Afgelopen 30 dagen">
          {newcomers.length ? <div className="grid gap-1 sm:grid-cols-2">{newcomers.map((n) => <div key={n.id}>{person(n, n.jobTitle ?? n.department?.name)}</div>)}</div>
            : <p className="text-sm text-muted">Geen nieuwe collega&apos;s.</p>}
        </Widget>
      ),
    },
  ];
  if (tools.length) {
    const favs = tools.filter((t) => t.favorite);
    const shown = (favs.length ? favs : tools).slice(0, 8);
    widgets.push({
      key: "tools", title: favs.length ? "Favoriete tools" : "Tools", description: "Je favoriete tools (markeer ze met een ster op de toolspagina)",
      node: (
        <Widget title={favs.length ? "Favoriete tools" : "Tools"} actions={link("/tools", "Alle tools")} bodyClassName="px-2 pb-2">
          <ul>{shown.map((t) => { const Icon = iconFor(t.icon); const inner = (
            <><span className="flex size-8 items-center justify-center rounded-md bg-accent-soft text-accent"><Icon className="size-4" /></span>
            <span className="min-w-0 flex-1"><span className="block text-sm">{t.name}</span>{t.description && <span className="block truncate text-xs text-muted">{t.description}</span>}</span>
            {t.external && <ExternalLink className="size-3.5 text-subtle" aria-label="opent in nieuw tabblad" />}</>);
            return (
              <li key={t.id}>{t.external
                ? <a href={t.href} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2">{inner}</a>
                : <Link href={t.href} className="flex items-center gap-3 rounded-md px-2 py-2 hover:bg-surface-2">{inner}</Link>}</li>
            ); })}</ul>
          {!favs.length && <p className="px-2 pt-1 text-xs text-muted">Tip: markeer je favorieten met een ster op de toolspagina.</p>}
        </Widget>
      ),
    });
  }
  if (myTasks) widgets.push({
    key: "taken", title: "Mijn taken", description: "Je open taken, eerst wat te laat is of vandaag af moet",
    node: (
      <Widget title="Mijn taken" subtitle={`${myTaskCount} open`} actions={link("/mijn-werk", "Mijn werk")} bodyClassName="px-2 pb-2">
        {myTasks.length ? (
          <ul>{myTasks.map((t) => {
            const late = t.dueDate && t.dueDate < taskToday;
            return (
              <li key={t.id}><Link href={`/taken/${t.id}`} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{t.title}</span><span className="block truncate text-xs text-muted">{formatTaskNumber(t.number)}{t.client ? ` · ${t.client.name}` : ""}</span></span>
                {t.dueDate && <span className={`whitespace-nowrap text-xs ${late ? "font-medium text-danger" : "text-muted"}`}>{describeDue(t.dueDate, taskToday)}</span>}
              </Link></li>
            );
          })}</ul>
        ) : <p className="px-2 pb-2 text-sm text-muted">Geen open taken. Lekker bezig!</p>}
      </Widget>
    ),
  });
  if (myProjects) widgets.push({
    key: "projecten", title: "Mijn projecten", description: "Lopende projecten waar je projectleider of teamlid bent",
    node: (
      <Widget title="Mijn projecten" actions={link("/projecten?weergave=mijn", "Alle")} bodyClassName="px-2 pb-2">
        {myProjects.length ? (
          <ul>{myProjects.map((p) => {
            const pr = projectProgress(p.tasks, p.phases);
            const cur = p.phases.find((f) => f.status === "ACTIVE");
            return (
              <li key={p.id}><Link href={`/projecten/${p.id}`} className="block rounded-md px-2 py-1.5 hover:bg-surface-2">
                <span className="flex items-center justify-between gap-2"><span className="truncate text-sm">{p.name}</span><span className="tabular text-xs text-muted">{pr}%</span></span>
                <span className="block truncate text-xs text-muted">{formatProjectNumber(p.number)}{p.client ? ` · ${p.client.name}` : ""}{cur ? ` · ${cur.name}` : ""}</span>
                <span className="mt-1 block h-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full bg-accent" style={{ width: `${pr}%` }} /></span>
              </Link></li>
            );
          })}</ul>
        ) : <p className="px-2 pb-2 text-sm text-muted">Je zit nog in geen lopend project.</p>}
      </Widget>
    ),
  });
  if (myWeek) widgets.push({
    key: "uren", title: "Mijn uren", description: "Geregistreerde uren deze week tegenover je contracturen",
    node: (
      <Widget title="Mijn uren" subtitle="Deze week" actions={link("/uren", "Uren")}>
        <p className="text-2xl font-semibold tabular">{formatHM(myWeek._sum.minutes ?? 0)}{self.weeklyMinutes ? <span className="text-sm font-normal text-muted"> / {formatHours(self.weeklyMinutes)} uur</span> : null}</p>
        {self.weeklyMinutes ? <div className="mt-2"><Progress label="Uren deze week" value={Math.min(100, ((myWeek._sum.minutes ?? 0) / self.weeklyMinutes) * 100)} showValue={false} /></div> : null}
        <p className="mt-2 text-xs text-muted">Start een timer met het klokje bovenin.</p>
      </Widget>
    ),
  });
  if (looseOpen) {
    const [newCount, infoCount, approved] = looseOpen;
    widgets.push({
      key: "losse-uren", title: "Losse uren te verwerken", description: "Inbox losse uren en meerwerk (verwerking en facturatie)",
      node: (
        <Widget title="Losse uren & meerwerk" actions={link("/losse-uren", "Inbox")}>
          <dl className="grid grid-cols-3 gap-3">
            {[["Te verwerken", String(newCount)], ["Info nodig", String(infoCount)], ["Te factureren", formatCents(approved.reduce((s2, l) => s2 + looseValueCents(l), 0), { rounded: true })]].map(([l, v]) => (
              <div key={l} className="rounded-md bg-surface-2/60 px-3 py-2"><dt className="text-xs text-muted">{l}</dt><dd className="text-lg font-semibold tabular">{v}</dd></div>
            ))}
          </dl>
        </Widget>
      ),
    });
  }
  if (clientData) {
    const [mine, attention] = clientData;
    widgets.push({
      key: "klanten", title: "Mijn klanten", description: "Klanten waar je accountmanager of betrokken bent, en klanten die aandacht vragen",
      node: (
        <Widget title="Mijn klanten" actions={link("/klanten?accountmanager=mij", "Alle")} bodyClassName="px-2 pb-2">
          {mine.length ? (
            <ul>{mine.map((c) => (
              <li key={c.id}><Link href={`/klanten/${c.id}`} className="flex items-center gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{c.name}</span><span className="block text-xs text-muted">{formatClientNumber(c.number)} · {c.accountManagerId === me.id ? "Accountmanager" : "Betrokken"}</span></span>
                {c.health && <Badge dot tone={CLIENT_HEALTH[c.health].tone}>{CLIENT_HEALTH[c.health].label}</Badge>}
              </Link></li>
            ))}</ul>
          ) : <p className="px-2 pb-2 text-sm text-muted">Je bent nog bij geen klanten accountmanager of betrokken.</p>}
          {attention.length > 0 && (
            <>
              <p className="mb-1 mt-3 px-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">Vraagt aandacht</p>
              <ul>{attention.map((c) => (
                <li key={c.id}><Link href={`/klanten/${c.id}`} className="flex items-start gap-3 rounded-md px-2 py-1.5 hover:bg-surface-2">
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm">{c.name}</span>{c.healthReason && <span className="block truncate text-xs text-muted">{c.healthReason}</span>}</span>
                  <Badge dot tone={CLIENT_HEALTH[c.health!].tone}>{CLIENT_HEALTH[c.health!].label}</Badge>
                </Link></li>
              ))}</ul>
            </>
          )}
        </Widget>
      ),
    });
  }
  if (teamStats) {
    const [byStatus, without2fa, expiring] = teamStats;
    const count = (s: string) => byStatus.find((x) => x.status === s)?._count ?? 0;
    widgets.push({
      key: "teamoverzicht", title: "Teamoverzicht", description: "Accounts, 2FA en aflopende toegang", wide: false,
      node: (
        <Widget title="Teamoverzicht" actions={link("/gebruikers", "Gebruikers")}>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[["Actief", count("ACTIVE")], ["Uitgenodigd", count("INVITED")], ["Voorbereid", count("PREPARED")], ["Zonder 2FA", without2fa]].map(([l, v]) => (
              <div key={l as string} className="rounded-md bg-surface-2/60 px-3 py-2"><dt className="text-xs text-muted">{l}</dt><dd className="text-xl font-semibold tabular">{v}</dd></div>
            ))}
          </dl>
          <p className="mb-1 mt-4 text-[11px] font-semibold uppercase tracking-wider text-subtle">Toegang verloopt binnen 30 dagen</p>
          {expiring.length ? <ul className="space-y-1">{expiring.map((u) => <li key={u.id} className="flex justify-between text-sm"><Link href={`/team/${u.id}`} className="hover:underline">{u.name}</Link><span className="text-muted">{formatDate(u.accessEndsAt!)}</span></li>)}</ul>
            : <p className="text-sm text-muted">Geen aflopende toegang.</p>}
        </Widget>
      ),
    });
  }
  if (can(me, "instellingen.bekijken")) widgets.push({
    key: "roadmap", title: "Ontwikkelroadmap", description: "Voortgang van het masterplan",
    node: (
      <Widget title="Ontwikkelroadmap" subtitle={`${done} van ${PHASES.length} fases afgerond`} actions={next && <Badge tone="accent">Volgende: fase {next.nr}</Badge>}>
        <Progress label="Voortgang" value={(done / PHASES.length) * 100} />
        <ul className="mt-3 space-y-1">
          {PHASES.filter((p) => p.nr <= done + 3).map((p) => (
            <li key={p.nr} className="flex items-center gap-2 text-[13px]">
              {p.done ? <CheckCircle2 className="size-3.5 text-success" aria-label="afgerond" /> : <CircleDashed className={`size-3.5 ${p.nr === next?.nr ? "text-accent" : "text-subtle"}`} aria-label="open" />}
              <span className="w-5 tabular text-subtle">{p.nr}</span><span className={p.done ? "" : "text-muted"}>{p.title}</span>
            </li>
          ))}
        </ul>
        <Link href="/fases" className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">Wat is er per fase gebouwd <ArrowRight className="size-3.5" /></Link>
      </Widget>
    ),
  });

  const defaultOrder = isManager
    ? ["teamoverzicht", "losse-uren", "taken", "uren", "projecten", "klanten", "roadmap", "team", "notities", "activiteit", "beveiliging", "tools", "nieuw", "profiel"]
    : ["taken", "uren", "projecten", "klanten", "profiel", "team", "notities", "tools", "nieuw", "beveiliging", "activiteit"];

  return (
    <>
      <section className="relative mb-6 overflow-hidden rounded-leaf bg-brand-raspberry px-6 py-7 text-brand-linen sm:px-8">
        <BrandPattern className="text-brand-berry opacity-45" size={1200} />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[13px] text-brand-linen/75">{formatDateLong(new Date())}</p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-[28px]">{greeting}, {me.firstName}</h1>
            <p className="mt-1 text-sm text-brand-linen/80">{[self.jobTitle, self.department?.name].filter(Boolean).join(" · ") || "Welkom in de Workspace"}</p>
          </div>
          {isManager && next && (
            <div className="flex items-center gap-3 rounded-lg bg-brand-prussian/25 px-4 py-3 backdrop-blur-sm">
              <BrandMark className="size-8 text-brand-linen" />
              <div className="text-[13px] leading-tight"><p className="font-semibold">{done} van {PHASES.length} fases afgerond</p><p className="text-brand-linen/75">Volgende: fase {next.nr} – {next.title}</p></div>
            </div>
          )}
        </div>
      </section>
      <DashboardGrid widgets={widgets} defaultOrder={defaultOrder} defaultHidden={isManager ? ["profiel"] : []} />
    </>
  );
}
