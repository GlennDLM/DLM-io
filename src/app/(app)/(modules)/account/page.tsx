import Link from "next/link";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { db } from "@/lib/db";
import { requireUser } from "@/server/auth/current-user";
import { PasswordForm, ProfileForm, SessionsList, TotpManage } from "./account-forms";
import { AvatarUploader } from "@/components/avatar-uploader";
import { emailPrefs } from "@/server/notifications";
import { mailConfigured } from "@/server/mail";
import { NotificationPrefs } from "./notification-prefs";

export const metadata = { title: "Mijn account" };

export default async function AccountPage() {
  const me = await requireUser();
  const sessions = await db.session.findMany({
    where: { userId: me.id, revokedAt: null, mfaPending: false, expiresAt: { gt: new Date() } },
    orderBy: { lastSeenAt: "desc" },
  });
  return (
    <>
      <PageHeader title="Mijn account" description="Je profiel, wachtwoord, tweestapsverificatie, ingelogde apparaten en meldingen." breadcrumbs={[{ label: "Mijn account" }]} />
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Profiel" description={me.roles.map((r) => r.name).join(" · ") || "Geen rol toegekend"} />
            <CardBody className="space-y-5">
              <AvatarUploader userId={me.id} name={me.name} src={me.avatarUrl} size="lg" />
              <ProfileForm firstName={me.firstName} lastName={me.lastName} phone={me.phone} email={me.email} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Wachtwoord wijzigen" description="Na het wijzigen word je op andere apparaten uitgelogd." />
            <CardBody><PasswordForm /></CardBody>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Tweestapsverificatie"
              description="Extra beveiliging met een code uit een authenticator-app (bijv. Google Authenticator, Microsoft Authenticator of 1Password)."
              actions={me.totpEnabled ? <Badge tone="success" dot>Aan</Badge> : <Badge tone="warning" dot>Uit</Badge>} />
            <CardBody>
              {me.totpEnabled ? <TotpManage required={me.requiresTwoFactor} /> : (
                <div className="flex items-start gap-3">
                  <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
                  <div>
                    <p className="text-sm">{me.requiresTwoFactor ? "Voor jouw rol is tweestapsverificatie verplicht." : "We raden tweestapsverificatie sterk aan."}</p>
                    <Link href="/account/tweestapsverificatie" className={buttonClasses("primary", "md", "mt-3")}><ShieldCheck className="size-4" />Instellen</Link>
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Ingelogde apparaten" description="Beëindig sessies die je niet herkent." />
            <CardBody>
              <SessionsList sessions={sessions.map((s) => ({ id: s.id, current: s.id === me.sessionId, userAgent: s.userAgent, ipAddress: s.ipAddress, createdAt: s.createdAt.toISOString(), lastSeenAt: s.lastSeenAt.toISOString() }))} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Meldingen" description="In de Workspace krijg je altijd alle meldingen. Kies hier welke je ook per e-mail wilt ontvangen." />
            <CardBody><NotificationPrefs initial={emailPrefs(me.preferences)} mailReady={mailConfigured()} /></CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
