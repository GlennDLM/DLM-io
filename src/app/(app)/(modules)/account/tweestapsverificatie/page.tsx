/* eslint-disable @next/next/no-img-element */
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { FormNotice } from "@/components/auth/auth-card";
import { requireUser } from "@/server/auth/current-user";
import { totpQrDataUrl } from "@/server/auth/totp";
import { ensurePendingTotpSecret } from "../actions";
import { EnableTotpForm } from "../account-forms";

export const metadata = { title: "Tweestapsverificatie instellen" };

export default async function TotpSetupPage() {
  const me = await requireUser();
  if (me.totpEnabled) redirect("/account");
  const secret = await ensurePendingTotpSecret(me.id);
  const { qr } = await totpQrDataUrl(secret, me.email);
  return (
    <>
      <PageHeader title="Tweestapsverificatie instellen" breadcrumbs={[{ label: "Mijn account", href: "/account" }, { label: "Tweestapsverificatie" }]} />
      {me.requiresTwoFactor && <FormNotice tone="info">Voor jouw rol is tweestapsverificatie verplicht. Stel het nu in om verder te gaan.</FormNotice>}
      <Card className="max-w-2xl">
        <CardBody className="grid gap-6 sm:grid-cols-[220px_1fr]">
          <div>
            <img src={qr} alt="QR-code voor je authenticator-app" width={220} height={220} className="rounded-lg border border-border" />
            <p className="mt-2 text-xs text-muted">Kun je niet scannen? Voer deze sleutel handmatig in:</p>
            <p className="mt-1 break-all rounded bg-surface-2 px-2 py-1 font-mono text-xs" data-testid="totp-secret">{secret.match(/.{1,4}/g)?.join(" ")}</p>
          </div>
          <div>
            <ol className="mb-5 list-decimal space-y-1.5 pl-5 text-sm text-muted">
              <li>Installeer een authenticator-app op je telefoon (bijv. Google Authenticator, Microsoft Authenticator of 1Password).</li>
              <li>Scan de QR-code met de app.</li>
              <li>Vul de 6-cijferige code in die de app toont.</li>
            </ol>
            <EnableTotpForm />
          </div>
        </CardBody>
      </Card>
    </>
  );
}
