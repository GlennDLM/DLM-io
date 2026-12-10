"use client";

import { useRouter } from "next/navigation";
import { Copy, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { revokeShareAction } from "../actions";

export function ShareRowActions({ id, url, canRevoke }: { id: string; url: string; canRevoke: boolean }) {
  const router = useRouter();
  const toast = useToast();
  return (
    <div className="flex justify-end gap-1">
      <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(url); toast("Link gekopieerd."); }}><Copy className="size-3.5" />Kopieer</Button>
      {canRevoke && <Button size="sm" variant="ghost" onClick={async () => { const res = await revokeShareAction(id); toast(res.message, res.ok ? "success" : "error"); if (res.ok) router.refresh(); }}><Undo2 className="size-3.5" />Intrekken</Button>}
    </div>
  );
}
