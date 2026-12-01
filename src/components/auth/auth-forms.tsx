"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { initialActionState, type ActionResult } from "@/lib/action-result";
import { acceptInvite, login, requestPasswordReset, resetPassword, setupFirstAdmin, verifyTwoFactor } from "@/server/auth/actions";
import { FormNotice } from "./auth-card";

type Act = (p: ActionResult, f: FormData) => Promise<ActionResult>;
/** Formulierkoppeling voor de auth-schermen: inline meldingen, invoer blijft behouden. */
function useAuthForm(action: Act) {
  const [state, dispatch, pending] = useActionState(action, initialActionState);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  const err = (k: string) => (!state.ok ? state.fieldErrors?.[k] : undefined);
  return { state, onSubmit, pending, err };
}

export function LoginForm({ back }: { back?: string }) {
  const { state, onSubmit, pending, err } = useAuthForm(login);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      <input type="hidden" name="terug" value={back ?? ""} />
      <TextField name="email" type="email" label="E-mailadres" autoComplete="username" required autoFocus error={err("email")} />
      <TextField name="password" type="password" label="Wachtwoord" autoComplete="current-password" required error={err("password")} />
      <Button type="submit" loading={pending} className="w-full">Inloggen</Button>
      <p className="text-center text-[13px]"><Link href="/wachtwoord-vergeten" className="text-accent hover:underline">Wachtwoord vergeten?</Link></p>
    </form>
  );
}

export function TwoFactorForm({ back }: { back?: string }) {
  const { state, onSubmit, pending, err } = useAuthForm(verifyTwoFactor);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      <input type="hidden" name="terug" value={back ?? ""} />
      <TextField name="code" label="Code uit je authenticator-app" inputMode="numeric" autoComplete="one-time-code" required autoFocus
        error={err("code")} hint="Of gebruik een van je herstelcodes (bijv. ABCDE-12345)" className="tracking-[0.3em]" />
      <Button type="submit" loading={pending} className="w-full">Bevestigen</Button>
      <p className="text-center text-[13px]"><Link href="/login" className="text-accent hover:underline">Terug naar inloggen</Link></p>
    </form>
  );
}

export function ForgotForm() {
  const { state, onSubmit, pending, err } = useAuthForm(requestPasswordReset);
  if (state.ok) return <FormNotice tone="success">{state.message}</FormNotice>;
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      <TextField name="email" type="email" label="E-mailadres" autoComplete="username" required autoFocus error={err("email")} />
      <Button type="submit" loading={pending} className="w-full">Herstellink aanvragen</Button>
      <p className="text-center text-[13px]"><Link href="/login" className="text-accent hover:underline">Terug naar inloggen</Link></p>
    </form>
  );
}

function NewPasswordFields({ err }: { err: (k: string) => string | undefined }) {
  return (
    <>
      <TextField name="password" type="password" label="Nieuw wachtwoord" autoComplete="new-password" required error={err("password")} hint="Minimaal 12 tekens. Een zin van een paar woorden werkt goed." />
      <TextField name="confirm" type="password" label="Herhaal wachtwoord" autoComplete="new-password" required error={err("confirm")} />
    </>
  );
}

export function ResetForm({ token }: { token: string }) {
  const { state, onSubmit, pending, err } = useAuthForm(resetPassword);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      <input type="hidden" name="token" value={token} />
      <NewPasswordFields err={err} />
      <Button type="submit" loading={pending} className="w-full">Wachtwoord opslaan</Button>
    </form>
  );
}

export function InviteForm({ token, email }: { token: string; email: string }) {
  const { state, onSubmit, pending, err } = useAuthForm(acceptInvite);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      <input type="hidden" name="token" value={token} />
      <TextField label="E-mailadres" value={email} readOnly disabled name="emailShown" autoComplete="username" />
      <NewPasswordFields err={err} />
      <Button type="submit" loading={pending} className="w-full">Account activeren</Button>
    </form>
  );
}

export function SetupForm({ needsToken }: { needsToken: boolean }) {
  const { state, onSubmit, pending, err } = useAuthForm(setupFirstAdmin);
  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      {!state.ok && state.message && <FormNotice tone="error">{state.message}</FormNotice>}
      {needsToken && <TextField name="setupToken" type="password" label="Setupcode" required error={err("setupToken")} hint="De waarde van SETUP_TOKEN uit de omgevingsinstellingen" />}
      <TextField name="name" label="Je naam" autoComplete="name" required error={err("name")} />
      <TextField name="email" type="email" label="E-mailadres" autoComplete="username" required error={err("email")} />
      <NewPasswordFields err={err} />
      <Button type="submit" loading={pending} className="w-full">Super admin aanmaken</Button>
    </form>
  );
}
