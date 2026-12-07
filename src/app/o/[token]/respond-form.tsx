"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { TextAreaField, TextField } from "@/components/ui/field";
import { initialActionState } from "@/lib/action-result";
import { formatCents } from "@/lib/format";
import { INTERVAL_LABEL, INTERVAL_SUFFIX, quoteTotals, type Interval } from "@/lib/sales";
import { acceptQuoteAction, rejectQuoteAction } from "./actions";

type Line = { id: string; description: string; totalCents: number; vatRate: number; interval: Interval; optional: boolean; selected: boolean };

/** Accepteren (met keuze voor optionele onderdelen) of afwijzen. */
export function RespondForm({ token, lines }: { token: string; lines: Line[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"accept" | "reject">("accept");
  const [chosen, setChosen] = useState<string[]>([]);
  const [acc, accept, accepting] = useActionState(acceptQuoteAction.bind(null, token), initialActionState);
  const [rej, reject, rejecting] = useActionState(rejectQuoteAction.bind(null, token), initialActionState);
  useEffect(() => { if (acc.ok || rej.ok) router.refresh(); }, [acc, rej, router]);
  const optional = lines.filter((l) => l.optional);
  const totals = useMemo(() => quoteTotals(lines.map((l) => ({ quantity: 1, unitPriceCents: l.totalCents, vatRate: l.vatRate, interval: l.interval, optional: l.optional, selected: !l.optional || chosen.includes(l.id) }))), [lines, chosen]);
  const err = (k: string) => (!acc.ok ? acc.fieldErrors?.[k] : undefined);

  if (mode === "reject") return (
    <form action={reject} className="space-y-4" aria-label="Offerte afwijzen">
      <TextAreaField name="reason" label="Wil je laten weten waarom? (optioneel)" rows={3} />
      {!rej.ok && rej.message && <p className="text-[13px] text-danger" role="alert">{rej.message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary" loading={rejecting}>Offerte afwijzen</Button>
        <Button type="button" variant="ghost" onClick={() => setMode("accept")}>Terug</Button>
      </div>
    </form>
  );

  return (
    <form action={accept} className="space-y-4" aria-label="Offerte accepteren">
      {optional.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-[14px] font-medium">Optionele onderdelen</legend>
          <div className="space-y-1.5">
            {optional.map((l) => (
              <label key={l.id} className="flex items-start gap-2 text-[14px]">
                <input type="checkbox" name="optional" value={l.id} checked={chosen.includes(l.id)} className="mt-0.5 size-4 accent-[var(--accent)]"
                  onChange={(e) => setChosen((c) => (e.target.checked ? [...c, l.id] : c.filter((x) => x !== l.id)))} />
                <span className="flex-1">{l.description}</span>
                <span className="tabular text-muted">{formatCents(l.totalCents)}{INTERVAL_SUFFIX[l.interval]}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <div className="rounded-md bg-surface-2 p-3 text-[14px]" aria-label="Totaal van je keuze">
        {(["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as Interval[]).filter((k) => totals[k].subtotal).map((k) => (
          <div key={k} className="flex justify-between"><span>{INTERVAL_LABEL[k]}</span><span className="tabular">{formatCents(totals[k].subtotal)} excl. btw · {formatCents(totals[k].total)} incl. btw</span></div>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField name="name" label="Je volledige naam" required autoComplete="name" error={err("name")} />
        <TextField name="role" label="Functie (optioneel)" autoComplete="organization-title" error={err("role")} />
      </div>
      <label className="flex items-start gap-2 text-[14px]">
        <input type="checkbox" name="agree" className="mt-0.5 size-4 accent-[var(--accent)]" />
        <span>Ik ga akkoord met deze offerte en de voorwaarden, en ben bevoegd om namens mijn organisatie te accepteren.</span>
      </label>
      {err("agree") && <p className="text-[13px] text-danger" role="alert">{err("agree")}</p>}
      {!acc.ok && acc.message && !acc.fieldErrors && <p className="text-[13px] text-danger" role="alert">{acc.message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={accepting}>Offerte accepteren</Button>
        <Button type="button" variant="ghost" onClick={() => setMode("reject")}>Niet akkoord</Button>
      </div>
    </form>
  );
}
