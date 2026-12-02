"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, Download, Laptop, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { useFormAction } from "@/components/ui/use-form-action";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, formatRelative } from "@/lib/format";
import { changePassword, disableTotp, enableTotp, regenerateRecoveryCodes, revokeSession, updateProfile } from "./actions";

export function ProfileForm({ firstName, lastName, phone, email }: { firstName: string; lastName: string; phone: string | null; email: string }) {
  const { onSubmit, pending, fieldError } = useFormAction(updateProfile);
  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <TextField name="firstName" label="Voornaam" defaultValue={firstName} required error={fieldError("firstName")} />
      <TextField name="lastName" label="Achternaam" defaultValue={lastName} error={fieldError("lastName")} />
      <TextField name="phone" type="tel" label="Telefoonnummer" defaultValue={phone ?? ""} error={fieldError("phone")} />
      <TextField label="E-mailadres" value={email} disabled readOnly hint="Wijzigen via een beheerder" />
      <div className="flex justify-end sm:col-span-2"><Button type="submit" loading={pending}>Opslaan</Button></div>
    </form>
  );
}

export function PasswordForm() {
  const [k, setK] = useState(0);
  const { onSubmit, pending, fieldError } = useFormAction(changePassword, { onSuccess: () => setK((x) => x + 1) });
  return (
    <form key={k} onSubmit={onSubmit} noValidate className="space-y-4">
      <TextField name="current" type="password" label="Huidig wachtwoord" autoComplete="current-password" required error={fieldError("current")} />
      <TextField name="password" type="password" label="Nieuw wachtwoord" autoComplete="new-password" required error={fieldError("password")} hint="Minimaal 12 tekens" />
      <TextField name="confirm" type="password" label="Herhaal nieuw wachtwoord" autoComplete="new-password" required error={fieldError("confirm")} />
      <div className="flex justify-end"><Button type="submit" loading={pending}>Wachtwoord wijzigen</Button></div>
    </form>
  );
}

export type SessionRow = { id: string; current: boolean; userAgent: string | null; ipAddress: string | null; createdAt: string; lastSeenAt: string };

function deviceLabel(ua: string | null) {
  if (!ua) return "Onbekend apparaat";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Mac OS/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Onbekend";
  const br = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${br} op ${os}`;
}

export function SessionsList({ sessions }: { sessions: SessionRow[] }) {
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <ul className="divide-y divide-border">
      {sessions.map((s) => (
        <li key={s.id} className="flex items-center gap-3 py-3">
          <Laptop className="size-4 shrink-0 text-muted" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm">{deviceLabel(s.userAgent)} {s.current && <Badge tone="success" dot>Dit apparaat</Badge>}</p>
            <p className="text-xs text-muted">Actief {formatRelative(s.lastSeenAt)} · ingelogd {formatDateTime(s.createdAt)}{s.ipAddress ? ` · ${s.ipAddress}` : ""}</p>
          </div>
          {!s.current && (
            <Button variant="secondary" size="sm" disabled={pending}
              onClick={() => start(async () => { const r = await revokeSession(s.id); toast(r.message, r.ok ? "success" : "error"); })}>
              Beëindigen
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}

export function RecoveryCodes({ codes }: { codes: string[] }) {
  const toast = useToast();
  const text = codes.join("\n");
  return (
    <div className="rounded-lg border border-warning/30 bg-warning-soft p-4">
      <p className="text-sm font-medium text-text">Bewaar je herstelcodes</p>
      <p className="mt-0.5 text-xs text-muted">Hiermee log je in als je je telefoon kwijt bent. Elke code werkt één keer. Ze worden maar één keer getoond.</p>
      <ul className="mt-3 grid grid-cols-2 gap-1.5 font-mono text-sm" aria-label="Herstelcodes">
        {codes.map((c) => <li key={c} className="rounded bg-surface px-2 py-1 text-center">{c}</li>)}
      </ul>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={() => { navigator.clipboard?.writeText(text); toast("Herstelcodes gekopieerd."); }}><Copy className="size-3.5" />Kopiëren</Button>
        <a className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-[13px] font-medium hover:bg-surface-2"
          href={`data:text/plain;charset=utf-8,${encodeURIComponent("Herstelcodes De Leo Media Workspace\n\n" + text)}`} download="herstelcodes-deleomedia.txt">
          <Download className="size-3.5" />Downloaden
        </a>
      </div>
    </div>
  );
}

export function EnableTotpForm() {
  const [codes, setCodes] = useState<string[] | null>(null);
  const { state, onSubmit, pending, fieldError } = useFormAction(enableTotp);
  const shown = codes ?? (state.ok ? state.data?.codes ?? null : null);
  if (shown) {
    return (
      <div className="space-y-4">
        <p className="flex items-center gap-2 text-sm text-success"><ShieldCheck className="size-4" />Tweestapsverificatie staat aan.</p>
        <RecoveryCodes codes={shown} />
        <Link href="/" className="inline-flex h-9 items-center rounded-md bg-accent px-3.5 text-sm font-medium text-accent-fg hover:bg-accent-hover" onClick={() => setCodes(shown)}>Verder naar de Workspace</Link>
      </div>
    );
  }
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <TextField name="code" label="Code uit je app" inputMode="numeric" autoComplete="one-time-code" required error={fieldError("code")} className="tracking-[0.3em]" />
      <Button type="submit" loading={pending}>Bevestigen en inschakelen</Button>
    </form>
  );
}

export function TotpManage({ required }: { required: boolean }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  const regen = useFormAction(regenerateRecoveryCodes, { onSuccess: () => undefined });
  const dis = useFormAction(disableTotp);
  const newCodes = codes ?? (regen.state.ok ? regen.state.data?.codes ?? null : null);
  return (
    <div className="space-y-5">
      {newCodes && <RecoveryCodes codes={newCodes} />}
      <form onSubmit={regen.onSubmit} noValidate className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <TextField name="password" type="password" label="Wachtwoord" autoComplete="current-password" containerClassName="flex-1" error={regen.fieldError("password")} />
        <Button type="submit" variant="secondary" loading={regen.pending} onClick={() => setCodes(null)}>Nieuwe herstelcodes</Button>
      </form>
      {required ? (
        <p className="text-xs text-muted">Voor jouw rol is tweestapsverificatie verplicht; uitschakelen is niet mogelijk.</p>
      ) : (
        <form onSubmit={dis.onSubmit} noValidate className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-end">
          <TextField name="password" type="password" label="Wachtwoord" autoComplete="current-password" containerClassName="flex-1" error={dis.fieldError("password")} />
          <Button type="submit" variant="danger" loading={dis.pending}>Uitschakelen</Button>
        </form>
      )}
    </div>
  );
}
