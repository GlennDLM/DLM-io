import "server-only";
import { db } from "@/lib/db";

export const DEFAULT_SETTINGS = { companyName: "De Leo Media" } as const;

/** Haalt de bedrijfsinstellingen op; maakt de standaardrij aan als die nog niet bestaat. */
export async function getCompanySettings() {
  return db.companySettings.upsert({ where: { id: "default" }, update: {}, create: { id: "default", ...DEFAULT_SETTINGS } });
}

export async function getActiveTools() {
  return db.externalTool.findMany({
    where: { isActive: true, deletedAt: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true, name: true, url: true, icon: true, description: true },
  });
}
