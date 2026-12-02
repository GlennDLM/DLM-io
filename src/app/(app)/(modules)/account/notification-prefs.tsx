"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/controls";
import { useToast } from "@/components/ui/toast";
import { NOTIFICATION_TYPES, type NotificationType } from "@/lib/tasks";
import { saveNotificationPrefs } from "../meldingen/actions";

export function NotificationPrefs({ initial, mailReady }: { initial: Record<NotificationType, boolean>; mailReady: boolean }) {
  const [prefs, setPrefs] = useState(initial);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();
  const dirty = JSON.stringify(prefs) !== JSON.stringify(initial);
  return (
    <div className="space-y-3">
      {!mailReady && <p className="rounded-md bg-surface-2/70 px-3 py-2 text-xs text-muted">Er is nog geen e-mailprovider ingesteld; je keuzes worden bewaard en werken zodra die er is.</p>}
      <div className="divide-y divide-border">
        {(Object.keys(NOTIFICATION_TYPES) as NotificationType[]).map((k) => (
          <div key={k} className="py-2"><Switch checked={prefs[k]} onChange={(v) => setPrefs((p) => ({ ...p, [k]: v }))} label={`E-mail: ${NOTIFICATION_TYPES[k].toLowerCase()}`} /></div>
        ))}
      </div>
      <div className="flex justify-end">
        <Button size="sm" disabled={!dirty} loading={pending} onClick={() => start(async () => { const r = await saveNotificationPrefs(prefs); toast(r.message, r.ok ? "success" : "error"); if (r.ok) router.refresh(); })}>Opslaan</Button>
      </div>
    </div>
  );
}
