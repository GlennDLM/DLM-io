"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { initialActionState } from "@/lib/action-result";
import { unlockTransferAction } from "./actions";

export function UnlockForm({ token }: { token: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(unlockTransferAction.bind(null, token), initialActionState);
  useEffect(() => { if (state.ok) router.refresh(); }, [state, router]);
  return (
    <form action={action} className="space-y-4">
      <TextField label="Wachtwoord" name="password" type="password" autoComplete="current-password" required autoFocus
        error={!state.ok && state.message ? state.message : undefined} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Controleren…" : "Bestanden tonen"}</Button>
    </form>
  );
}
