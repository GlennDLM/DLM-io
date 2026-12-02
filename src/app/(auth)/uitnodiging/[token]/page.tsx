import { db } from "@/lib/db";
import { sha256 } from "@/server/auth/crypto";
import { AuthHeading, FormNotice } from "@/components/auth/auth-card";
import { InviteForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Uitnodiging" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: true } });
  const valid = t && t.type === "INVITE" && !t.usedAt && t.expiresAt > new Date() && t.user.status === "INVITED";
  if (!valid) {
    return (
      <>
        <AuthHeading title="Uitnodiging" />
        <FormNotice tone="error">Deze uitnodiging is ongeldig of verlopen. Vraag een beheerder om een nieuwe uitnodiging.</FormNotice>
      </>
    );
  }
  return (
    <>
      <AuthHeading title={`Welkom, ${t.user.name.split(" ")[0]}`} description="Kies een wachtwoord om je account te activeren." />
      <InviteForm token={token} email={t.user.email ?? ""} />
    </>
  );
}
