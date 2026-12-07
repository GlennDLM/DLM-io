import "server-only";
import { db } from "@/lib/db";
import type { Permission } from "@/lib/permissions";
import { INTERNAL_TOOLS, toolVisibleFor } from "@/lib/tools";
import { can, type CurrentUser } from "@/server/auth/current-user";

export type VisibleTool = {
  id: string; name: string; url: string; description: string | null; icon: string; category: string | null;
  kind: "EXTERNAL" | "INTERNAL"; openMode: "NEW_TAB" | "EMBED"; favorite: boolean; href: string; external: boolean;
};

/** Waar een tool naartoe linkt: intern pad, embed-pagina of de externe site (nieuw tabblad). */
export function toolHref(t: { id: string; url: string; kind: string; openMode: string }) {
  if (t.kind === "INTERNAL") return { href: t.url, external: false };
  if (t.openMode === "EMBED") return { href: `/tools/open/${t.id}`, external: false };
  return { href: t.url, external: true };
}

/**
 * Tools die deze gebruiker mag zien: actief, binnen de ingestelde rollen/vakgebieden,
 * en voor interne tools met een eigen recht (bijv. transfertool) alleen met dat recht.
 * Favorieten eerst (in eigen volgorde), daarna op volgorde en naam.
 */
export async function visibleTools(user: CurrentUser): Promise<VisibleTool[]> {
  if (!can(user, "tools.bekijken")) return [];
  const [tools, me] = await Promise.all([
    db.externalTool.findMany({ where: { isActive: true, deletedAt: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { favorites: { where: { userId: user.id } } } }),
    db.user.findUnique({ where: { id: user.id }, select: { roles: { select: { roleId: true } }, disciplines: { select: { disciplineId: true } } } }),
  ]);
  const profile = { roleIds: me?.roles.map((r) => r.roleId) ?? [], disciplineIds: me?.disciplines.map((d) => d.disciplineId) ?? [], isSuperAdmin: user.isSuperAdmin };
  return tools
    .filter((t) => toolVisibleFor(t, profile))
    .filter((t) => {
      const reg = t.internalKey ? INTERNAL_TOOLS.find((i) => i.key === t.internalKey) : null;
      return t.kind === "EXTERNAL" || (reg && (!reg.permission || can(user, reg.permission as Permission)));
    })
    .map((t) => ({
      id: t.id, name: t.name, url: t.url, description: t.description, icon: t.icon, category: t.category, kind: t.kind, openMode: t.openMode,
      favorite: t.favorites.length > 0, ...toolHref(t),
    }))
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));
}

export async function toggleFavorite(user: CurrentUser, toolId: string) {
  const visible = await visibleTools(user);
  if (!visible.some((t) => t.id === toolId)) throw new Error("NOT_VISIBLE");
  const existing = await db.toolFavorite.findUnique({ where: { userId_toolId: { userId: user.id, toolId } } });
  if (existing) { await db.toolFavorite.delete({ where: { userId_toolId: { userId: user.id, toolId } } }); return false; }
  await db.toolFavorite.create({ data: { userId: user.id, toolId } });
  return true;
}
