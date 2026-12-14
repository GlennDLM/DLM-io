"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ImageUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { initialActionState } from "@/lib/action-result";
import { removeClientLogo, uploadClientLogo } from "@/server/client-logo-actions";

/** Verkleint het logo tot max. 512 px (verhouding blijft gelijk) en zet het om naar PNG, zodat het ook in PDF's past. */
async function toPng(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 512 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Omzetten mislukt"))), "image/png"));
}

export function ClientLogoUploader({ clientId, src, canEdit }: { clientId: string; src: string | null; canEdit: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const onFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("Kies een afbeelding (PNG, JPG, WebP of SVG).", "error"); return; }
    start(async () => {
      try {
        const fd = new FormData();
        fd.set("clientId", clientId);
        fd.set("logo", await toPng(file), "logo.png");
        const r = await uploadClientLogo(initialActionState, fd);
        toast(r.message, r.ok ? "success" : "error");
        if (r.ok) router.refresh();
      } catch {
        toast("Dit logo kon niet worden gelezen. Probeer een PNG of JPG.", "error");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  };
  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className="flex h-16 w-32 items-center justify-center rounded-lg border border-border bg-white p-2">
        {src ? <img src={src} alt="Klantlogo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-subtle">Geen logo</span>}
      </div>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Klantlogo kiezen" onChange={(e) => onFile(e.target.files?.[0])} />
          <Button variant="secondary" size="sm" loading={pending} onClick={() => input.current?.click()}><ImageUp className="size-4" />{src ? "Logo wijzigen" : "Logo toevoegen"}</Button>
          {src && <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await removeClientLogo(clientId); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}><Trash2 className="size-4" />Verwijderen</Button>}
        </div>
      )}
    </div>
  );
}
