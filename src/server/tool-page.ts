import "server-only";
import { notFound } from "next/navigation";
import { requirePagePermission } from "@/server/auth/current-user";
import { visibleTools } from "@/server/tools";

/** Interne toolpagina: alleen als de tool actief is en voor deze gebruiker zichtbaar (rollen/vakgebieden). */
export async function requireInternalTool(key: string) {
  const me = await requirePagePermission("tools.bekijken");
  const tool = (await visibleTools(me)).find((t) => t.kind === "INTERNAL" && t.url === `/tools/${key}`);
  if (!tool) notFound();
  return { me, tool };
}
