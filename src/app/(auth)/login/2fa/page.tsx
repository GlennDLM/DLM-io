import { redirect } from "next/navigation";
import { readSessionToken, findSession } from "@/server/auth/session";
import { AuthHeading } from "@/components/auth/auth-card";
import { TwoFactorForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Tweestapsverificatie" };

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ terug?: string }> }) {
  const token = await readSessionToken();
  const s = token ? await findSession(token) : null;
  if (!s?.mfaPending) redirect("/login");
  return (
    <>
      <AuthHeading title="Tweestapsverificatie" description="Open je authenticator-app en vul de 6-cijferige code in." />
      <TwoFactorForm back={(await searchParams).terug} />
    </>
  );
}
