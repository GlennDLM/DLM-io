import Link from "next/link";
import { db } from "@/lib/db";
import { sha256 } from "@/server/auth/crypto";
import { AuthHeading, FormNotice } from "@/components/auth/auth-card";
import { ResetForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Nieuw wachtwoord" };

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await db.authToken.findUnique({ where: { tokenHash: sha256(token) } });
  const valid = t && t.type === "PASSWORD_RESET" && !t.usedAt && t.expiresAt > new Date();
  return (
    <>
      <AuthHeading title="Nieuw wachtwoord instellen" />
      {valid ? <ResetForm token={token} /> : (
        <FormNotice tone="error">Deze herstellink is ongeldig of verlopen. <Link href="/wachtwoord-vergeten" className="underline">Vraag een nieuwe aan</Link>.</FormNotice>
      )}
    </>
  );
}
