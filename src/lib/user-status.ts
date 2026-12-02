import type { Tone } from "@/components/ui/badge";

/** Statuslabels voor accounts (actief krijgt geen label in overzichten). */
export const STATUS_BADGE: Record<string, { label: string; tone: Tone } | undefined> = {
  PREPARED: { label: "Voorbereid", tone: "neutral" }, INVITED: { label: "Uitgenodigd", tone: "accent" },
  BLOCKED: { label: "Geblokkeerd", tone: "danger" }, DEACTIVATED: { label: "Uit dienst", tone: "neutral" },
};
