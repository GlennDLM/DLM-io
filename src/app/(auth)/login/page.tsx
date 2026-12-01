import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/server/auth/current-user";
import { AuthHeading, FormNotice } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Inloggen" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ terug?: string; hersteld?: string; uitgelogd?: string }> }) {
  if (await getCurrentUser()) redirect("/");
  if ((await db.user.count()) === 0) redirect("/setup");
  const sp = await searchParams;
  return (
    <>
      <AuthHeading title="Inloggen" description="Log in met je zakelijke e-mailadres." />
      {sp.hersteld && <FormNotice tone="success">Je wachtwoord is gewijzigd. Log in met je nieuwe wachtwoord.</FormNotice>}
      {sp.uitgelogd && <FormNotice tone="info">Je bent uitgelogd.</FormNotice>}
      <LoginForm back={sp.terug} />
    </>
  );
}
