"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Camera, Trash2 } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { initialActionState } from "@/lib/action-result";
import { removeAvatar, uploadAvatar } from "@/server/avatar-actions";

/** Snijdt de foto vierkant bij (midden) en verkleint naar 256×256 WebP in de browser. */
async function toSquareWebp(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 256, 256);
  return new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Omzetten mislukt"))), "image/webp", 0.85));
}

export function AvatarUploader({ userId, name, src, size = "xl" }: { userId: string; name: string; src: string | null; size?: "lg" | "xl" }) {
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const onFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast("Kies een afbeelding (JPG, PNG, WebP of HEIC).", "error"); return; }
    start(async () => {
      try {
        const fd = new FormData();
        fd.set("userId", userId);
        fd.set("avatar", await toSquareWebp(file), "avatar.webp");
        const r = await uploadAvatar(initialActionState, fd);
        toast(r.message, r.ok ? "success" : "error");
        if (r.ok) router.refresh();
      } catch {
        toast("Deze foto kon niet worden gelezen. Probeer een JPG of PNG.", "error");
      } finally {
        if (input.current) input.current.value = "";
      }
    });
  };
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} src={src} size={size} />
      <div className="flex flex-wrap gap-2">
        <input ref={input} type="file" accept="image/*" className="sr-only" aria-label="Profielfoto kiezen" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button variant="secondary" size="sm" loading={pending} onClick={() => input.current?.click()}><Camera className="size-4" />{src ? "Foto wijzigen" : "Foto toevoegen"}</Button>
        {src && <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await removeAvatar(userId); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}><Trash2 className="size-4" />Verwijderen</Button>}
      </div>
    </div>
  );
}
