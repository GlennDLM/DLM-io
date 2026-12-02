import { CheckCircle2, CircleAlert } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { SettingsNav } from "@/components/layout/settings-nav";
import { db } from "@/lib/db";
import { can, requirePagePermission } from "@/server/auth/current-user";
import { POLICY } from "@/server/auth/policy";
import { mailConfigured } from "@/server/mail";
import { SessionsTable } from "./sessions-table";

export const metadata = { title: "Beveiliging" };

export default async function SecurityPage() {
  const me = await requirePagePermission("beveiliging.bekijken");
  const [sessions, roles2fa, withoutTotp] = await Promise.all([
    db.session.findMany({ where: { revokedAt: null, mfaPending: false, expiresAt: { gt: new Date() } }, include: { user: true }, orderBy: { lastSeenAt: "desc" }, take: 200 }),
    db.role.findMany({ where: { requiresTwoFactor: true }, select: { name: true } }),
    db.user.count({ where: { status: "ACTIVE", totpEnabledAt: null } }),
  ]);
  const policy = [
    ["Wachtwoorden", `Minimaal ${POLICY.passwordMinLength} tekens, opgeslagen met Argon2id`],
    ["Mislukte pogingen", `Na ${POLICY.maxFailedLogins} pogingen ${POLICY.lockMinutes} minuten vergrendeld`],
    ["Sessies", `Verlopen na ${POLICY.sessionIdleDays} dagen inactiviteit, uiterlijk na ${POLICY.sessionMaxDays} dagen`],
    ["Uitnodigingen", `${POLICY.inviteDays} dagen geldig, eenmalig te gebruiken`],
    ["Herstellinks", `${POLICY.resetHours} uur geldig, eenmalig; alle sessies worden beëindigd`],
    ["2FA verplicht voor", roles2fa.map((r) => r.name).join(", ") || "geen rollen"],
    ["Prullenbak", `Definitief verwijderen pas na ${POLICY.trashRetentionDays} dagen`],
    ["Logboek", "Alleen toevoegen; wijzigen of wissen wordt door de database geweigerd"],
  ];
  return (
    <>
      <PageHeader title="Instellingen" breadcrumbs={[{ label: "Instellingen", href: "/instellingen" }, { label: "Beveiliging" }]} />
      <SettingsNav user={me} active="beveiliging" />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Beveiligingsbeleid" description="Vast ingesteld in de applicatie." />
            <dl className="divide-y divide-border">
              {policy.map(([k, v]) => (
                <div key={k} className="px-5 py-2.5"><dt className="text-xs text-muted">{k}</dt><dd className="text-sm">{v}</dd></div>
              ))}
            </dl>
          </Card>
          <Card>
            <CardHeader title="Status" />
            <CardBody className="space-y-2 text-sm">
              <p className="flex items-start gap-2">{mailConfigured() ? <CheckCircle2 className="mt-0.5 size-4 text-success" /> : <CircleAlert className="mt-0.5 size-4 text-warning" />}
                {mailConfigured() ? "E-mail is ingesteld: uitnodigingen en herstellinks worden verstuurd." : "E-mail is nog niet ingesteld: beheerders delen uitnodigings- en herstellinks zelf."}</p>
              <p className="flex items-start gap-2">{withoutTotp === 0 ? <CheckCircle2 className="mt-0.5 size-4 text-success" /> : <CircleAlert className="mt-0.5 size-4 text-warning" />}
                {withoutTotp === 0 ? "Alle actieve gebruikers gebruiken tweestapsverificatie." : `${withoutTotp} actieve gebruiker(s) zonder tweestapsverificatie.`}</p>
            </CardBody>
          </Card>
        </div>
        <Card>
          <CardHeader title="Actieve sessies" description={`${sessions.length} ingelogde apparaten`} />
          <SessionsTable canRevoke={can(me, "beveiliging.bewerken")}
            rows={sessions.map((s) => ({ id: s.id, user: s.user.name, email: s.user.email ?? "", current: s.id === me.sessionId, ua: s.userAgent, ip: s.ipAddress, createdAt: s.createdAt.toISOString(), lastSeenAt: s.lastSeenAt.toISOString() }))} />
        </Card>
      </div>
    </>
  );
}
