import { AppShell } from "@/components/layout/app-shell";
import { getActiveTools } from "@/server/settings";
import { env } from "@/lib/env";
import { connection } from "next/server";

const ENV_LABELS = { development: "Ontwikkelomgeving", test: "Testomgeving", production: null } as const;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await connection(); // altijd actuele gegevens; geen statische build van de shell
  const tools = await getActiveTools();
  return <AppShell tools={tools} envLabel={ENV_LABELS[env.APP_ENV]}>{children}</AppShell>;
}
