"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

/** Toont een uitnodigingslink om te kopiëren (als e-mail niet is ingesteld of ter controle). */
export function LinkDialog({ link, onClose }: { link: { link: string; mailSent: boolean } | null; onClose: () => void }) {
  const toast = useToast();
  return (
    <Modal open={!!link} onClose={onClose} title="Uitnodiging aangemaakt" footer={<Button onClick={onClose}>Klaar</Button>}>
      {link && (
        <div className="space-y-2">
          <p className="text-sm text-muted">{link.mailSent ? "De uitnodiging is per e-mail verstuurd. De link hieronder werkt ook." : "E-mail is nog niet ingesteld. Deel deze link via een veilig kanaal (bijv. een persoonlijk bericht). De link is 7 dagen geldig en werkt één keer."}</p>
          <div className="flex gap-2">
            <input readOnly value={link.link} aria-label="Link" onFocus={(e) => e.currentTarget.select()} data-testid="access-link"
              className="h-9 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-3 font-mono text-xs" />
            <Button variant="secondary" onClick={() => { navigator.clipboard?.writeText(link.link); toast("Link gekopieerd."); }}><Copy className="size-4" />Kopiëren</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
