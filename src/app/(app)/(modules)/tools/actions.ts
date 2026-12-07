"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { requireActionPermission } from "@/server/auth/current-user";
import { guard } from "@/server/auth/guard";
import { toggleFavorite } from "@/server/tools";

export async function toggleFavoriteAction(toolId: string): Promise<ActionResult<{ favorite: boolean }>> {
  return guard(async () => {
    const actor = await requireActionPermission("tools.bekijken");
    try {
      const favorite = await toggleFavorite(actor, toolId);
      revalidatePath("/", "layout");
      return { ok: true, message: favorite ? "Toegevoegd aan je favorieten." : "Verwijderd uit je favorieten.", data: { favorite } };
    } catch {
      return { ok: false, message: "Deze tool is niet (meer) beschikbaar." };
    }
  });
}
