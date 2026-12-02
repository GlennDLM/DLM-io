import Link from "next/link";
import { notFound } from "next/navigation";
import { Mail, Phone } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { db } from "@/lib/db";
import { formatDate, formatRelative } from "@/lib/format";
import { WEEKDAYS, minutesToHours } from "@/lib/organization";
import { can, requireUser } from "@/server/auth/current-user";
import { avatarUrl, canSeeWorkDetails, employeeFormOptions } from "@/server/team";
import { STATUS_BADGE } from "@/lib/user-status";
import { ProfileActions } from "./profile-actions";
import { AvatarUploader as AvatarUploaderCompact } from "@/components/avatar-uploader";

/** Zelfde zichtbaarheidsregel als de pagina, zodat namen niet via de titel uitlekken. */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const u = await db.user.findUnique({ where: { id: (await params).id }, select: { id: true, name: true, status: true } });
  if (!u || (!can(me, "gebruikers.bekijken") && u.status !== "ACTIVE" && u.id !== me.id)) notFound();
  return { title: u.name };
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="grid grid-cols-[150px_1fr] gap-3 py-2 text-sm"><dt className="text-muted">{label}</dt><dd className="min-w-0">{children}</dd></div>;
}

export default async function ProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ bewerken?: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const isManager = can(me, "gebruikers.bekijken");
  const u = await db.user.findUnique({
    where: { id },
    include: {
      department: true, supervisor: true,
      supervisees: { where: { status: { not: "DEACTIVATED" } }, orderBy: { name: "asc" } },
      disciplines: { include: { discipline: true } }, roles: { include: { role: true } },
    },
  });
  // Collega's zien alleen actieve profielen; beheerders alles
  if (!u || (!isManager && u.status !== "ACTIVE" && u.id !== me.id)) notFound();
  const work = canSeeWorkDetails(me, u.id);
  const canEdit = can(me, "gebruikers.bewerken") && (me.isSuperAdmin || !u.roles.some((r) => r.role.key === "super_admin"));
  const st = isManager ? STATUS_BADGE[u.status] : undefined;
  const person = (p: { id: string; name: string; avatarUpdatedAt: Date | null } | null) => p
    ? <Link href={`/team/${p.id}`} className="inline-flex items-center gap-2 hover:underline"><Avatar name={p.name} src={avatarUrl(p)} size="sm" />{p.name}</Link>
    : <span className="text-subtle">–</span>;

  return (
    <>
      <PageHeader title={u.name} breadcrumbs={[{ label: "Team", href: "/team" }, { label: u.name }]} />
      <Card className="mb-6">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          {canEdit || u.id === me.id ? <AvatarUploaderCompact userId={u.id} name={u.name} src={avatarUrl(u)} /> : <Avatar name={u.name} src={avatarUrl(u)} size="xl" />}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{u.name}</h2>
              {st && <Badge tone={st.tone} dot>{st.label}</Badge>}
            </div>
            <p className="text-sm text-muted">{u.jobTitle ?? "Geen functie"}{u.department ? ` · ${u.department.name}` : ""}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{u.disciplines.map((d) => <Badge key={d.disciplineId} tone={(d.discipline.domain as "social" | "web" | "content" | null) ?? "neutral"}>{d.discipline.name}</Badge>)}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {u.email && <a href={`mailto:${u.email}`} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm hover:bg-surface-2"><Mail className="size-4" />E-mail</a>}
            {u.phone && <a href={`tel:${u.phone.replace(/\s/g, "")}`} className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm hover:bg-surface-2"><Phone className="size-4" />Bellen</a>}
            {(canEdit || u.id === me.id) && (
              <ProfileActions name={u.name}
                isSelf={u.id === me.id} canEdit={canEdit} openEdit={(await searchParams).bewerken === "1" && canEdit}
                status={u.status} hasEmail={!!u.email}
                options={canEdit ? await employeeFormOptions(me) : null}
                values={{
                  id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone, jobTitle: u.jobTitle,
                  departmentId: u.departmentId, supervisorId: u.supervisorId, weeklyMinutes: u.weeklyMinutes,
                  workDays: u.workDays, disciplineIds: u.disciplines.map((d) => d.disciplineId), roleIds: u.roles.map((r) => r.roleId),
                  accessStartsAt: u.accessStartsAt?.toISOString() ?? null, accessEndsAt: u.accessEndsAt?.toISOString() ?? null, status: u.status,
                }}
              />
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Contact en organisatie" />
          <CardBody><dl className="divide-y divide-border">
            <Row label="E-mailadres">{u.email ? <a className="text-accent hover:underline" href={`mailto:${u.email}`}>{u.email}</a> : <span className="text-subtle">–</span>}</Row>
            <Row label="Telefoon">{u.phone ?? <span className="text-subtle">–</span>}</Row>
            <Row label="Afdeling">{u.department?.name ?? <span className="text-subtle">–</span>}</Row>
            <Row label="Begeleider">{person(u.supervisor)}</Row>
            {u.supervisees.length > 0 && <Row label="Begeleidt">{<span className="flex flex-col gap-1.5">{u.supervisees.map((r) => <span key={r.id}>{person(r)}</span>)}</span>}</Row>}
          </dl></CardBody>
        </Card>
        {work && (
          <Card>
            <CardHeader title="Werk en account" description={u.id === me.id ? "Alleen zichtbaar voor jou en beheerders." : "Alleen zichtbaar voor beheerders en de medewerker zelf."} />
            <CardBody><dl className="divide-y divide-border">
              <Row label="Contracturen">{u.weeklyMinutes != null ? `${minutesToHours(u.weeklyMinutes)} uur per week` : <span className="text-subtle">–</span>}</Row>
              <Row label="Werkdagen">
                <span className="flex gap-1">{WEEKDAYS.map((d) => (
                  <span key={d.n} title={d.long} className={u.workDays.includes(d.n) ? "rounded bg-accent-soft px-1.5 text-[12px] font-medium text-accent" : "rounded px-1.5 text-[12px] text-subtle"}>{d.short}</span>
                ))}</span>
              </Row>
              <Row label="Startdatum">{u.accessStartsAt ? formatDate(u.accessStartsAt) : <span className="text-subtle">–</span>}</Row>
              <Row label="Einddatum">{u.accessEndsAt ? formatDate(u.accessEndsAt) : <span className="text-subtle">–</span>}</Row>
              <Row label="Rollen">{u.roles.map((r) => r.role.name).join(", ") || <span className="text-subtle">–</span>}</Row>
              <Row label="Laatst ingelogd">{u.lastLoginAt ? formatRelative(u.lastLoginAt) : <span className="text-subtle">Nog niet</span>}</Row>
            </dl></CardBody>
          </Card>
        )}
      </div>
    </>
  );
}
