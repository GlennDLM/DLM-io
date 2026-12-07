import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { visibleTools } from "@/server/tools";
import { requireUser } from "@/server/auth/current-user";
import { ALL_PERMISSIONS } from "@/lib/permissions";
import { env } from "@/lib/env";
import { readPreferences } from "@/lib/preferences";
import { runningTimer } from "@/server/hours";

const ENV_LABELS = { development: "Ontwikkelomgeving", test: "Testomgeving", production: null } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(); // geen geldige sessie → /login

  // Verplichte tweestapsverificatie (per rol instelbaar): eerst instellen, daarna verder
  const path = (await headers()).get("x-pathname") ?? "/";
  if (user.requiresTwoFactor && !user.totpEnabled && !path.startsWith("/account")) redirect("/account/tweestapsverificatie");

  const tools = (await visibleTools(user)).map((t) => ({ id: t.id, name: t.name, url: t.url, icon: t.icon, description: t.description, href: t.href, external: t.external, favorite: t.favorite, category: t.category }));
  const permissions = user.isSuperAdmin ? ALL_PERMISSIONS : [...user.perms.map.keys()];
  const timer = await runningTimer(user.id);
  return (
    <AppShell timer={timer} preferences={readPreferences(user.preferences)} tools={tools} envLabel={ENV_LABELS[env.APP_ENV]} showDesignLink={env.APP_ENV !== "production"}
      user={{ name: user.name, email: user.email, avatarUrl: user.avatarUrl, roles: user.roles.map((r) => r.name), permissions, mustSetup2fa: user.requiresTwoFactor && !user.totpEnabled }}>
      {children}
    </AppShell>
  );
}
