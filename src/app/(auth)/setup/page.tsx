import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { AuthHeading, FormNotice } from "@/components/auth/auth-card";
import { SetupForm } from "@/components/auth/auth-forms";

export const metadata = { title: "Eerste installatie" };

/** Alleen beschikbaar zolang er nog geen gebruikers zijn. */
export default async function SetupPage() {
  if ((await db.user.count()) > 0) redirect("/login");
  const online = env.APP_ENV !== "development";
  return (
    <>
      <AuthHeading title="Eerste installatie" description="Maak het eerste account aan. Dit account wordt super admin; daarna nodig je collega's uit." />
      {online && !env.SETUP_TOKEN
        ? <FormNotice tone="error">De setup is uitgeschakeld. Stel eerst de omgevingsvariabele SETUP_TOKEN in.</FormNotice>
        : <SetupForm needsToken={online} />}
    </>
  );
}
