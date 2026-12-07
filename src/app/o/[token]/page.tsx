import { cookies } from "next/headers";
import { CheckCircle2, Download } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { formatCents, formatDateLong, formatDateTime } from "@/lib/format";
import { INTERVAL_LABEL, INTERVAL_SUFFIX, formatQty, type Interval } from "@/lib/sales";
import { SESSION_COOKIE } from "@/server/auth/session";
import { markViewed, publicQuote } from "@/server/quotes";
import { RespondForm } from "./respond-form";

export const metadata = { title: "Offerte" };

function Message({ title, text }: { title: string; text: string }) {
  return (<div className="space-y-2 text-center"><h1 className="text-xl font-semibold">{title}</h1><p className="text-[14px] text-muted">{text}</p></div>);
}

export default async function PublicQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pub = await publicQuote(token);
  if (!pub) return <Message title="Offerte niet gevonden" text="Controleer of je de volledige link hebt geopend. Neem anders contact op met De Leo Media." />;
  const { quote: q, snapshot: s, revising } = pub;
  // Alleen meetellen als 'bekeken' wanneer er geen medewerker is ingelogd.
  if (!(await cookies()).get(SESSION_COOKIE)) await markViewed(token);

  const shown = s.lines.filter((l) => !l.optional || q.status !== "ACCEPTED" || l.selected);
  const intervals = (["ONCE", "MONTHLY", "QUARTERLY", "YEARLY"] as Interval[]).filter((k) => s.totals[k].subtotal);

  return (
    <article className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-[13px] text-muted">Offerte {s.code}{s.version > 1 ? ` · versie ${s.version}` : ""} · {s.from.name}</p>
          <h1 className="text-2xl font-semibold">{s.title}</h1>
          <p className="mt-1 text-[13px] text-muted">{s.to.company ?? s.to.contactName}{s.to.contactName && s.to.company ? ` · t.a.v. ${s.to.contactName}` : ""} · geldig tot en met {formatDateLong(s.validUntil)}</p>
        </div>
        <a href={`/o/${token}/pdf`} className={buttonClasses("secondary", "sm")} target="_blank" rel="noopener"><Download className="size-4" />Download PDF</a>
      </header>

      {q.status === "ACCEPTED" && s.accepted && (
        <div className="flex items-start gap-2 rounded-md border border-success/40 bg-success/10 p-3 text-[14px]" role="status">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" />
          <span>Geaccepteerd door <strong>{s.accepted.name}</strong>{s.accepted.role ? ` (${s.accepted.role})` : ""} op {formatDateTime(s.accepted.at)}. Bedankt voor je vertrouwen! We nemen snel contact met je op over de vervolgstappen.</span>
        </div>
      )}
      {q.status === "REJECTED" && <div className="rounded-md border border-border bg-surface-2 p-3 text-[14px]" role="status">Je hebt aangegeven niet akkoord te gaan met deze offerte. Bedankt voor je reactie.</div>}
      {q.status === "EXPIRED" && <div className="rounded-md border border-border bg-surface-2 p-3 text-[14px]" role="status">Deze offerte is verlopen. Neem contact op met {s.owner?.name ?? s.from.name} voor een actuele offerte.</div>}
      {revising && <div className="rounded-md border border-warning/40 bg-warning/10 p-3 text-[14px]" role="status">We werken deze offerte op dit moment bij. Je ontvangt binnenkort een nieuwe versie; tot die tijd kun je hem niet accepteren.</div>}

      {s.intro && <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">{s.intro}</p>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-[14px]" aria-label="Onderdelen">
          <thead className="border-b border-border text-left text-[12.5px] text-muted">
            <tr><th className="py-2 pr-2 font-medium">Omschrijving</th><th className="px-2 py-2 text-right font-medium">Aantal</th><th className="px-2 py-2 text-right font-medium">Prijs</th><th className="py-2 pl-2 text-right font-medium">Totaal</th></tr>
          </thead>
          <tbody className="divide-y divide-border align-top">
            {shown.map((l) => (
              <tr key={l.id}>
                <td className="py-2.5 pr-2">
                  <div className="font-medium">{l.description}{l.optional && <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[11.5px] font-normal text-muted">{q.status === "ACCEPTED" ? "Gekozen optie" : "Optioneel"}</span>}</div>
                  {l.details && <div className="whitespace-pre-wrap text-[13px] text-muted">{l.details}</div>}
                  {l.interval !== "ONCE" && <div className="text-[12.5px] text-muted">{INTERVAL_LABEL[l.interval]}</div>}
                </td>
                <td className="tabular px-2 py-2.5 text-right">{formatQty(l.quantity)} {l.unit}</td>
                <td className="tabular px-2 py-2.5 text-right">{formatCents(l.unitPriceCents)}{l.discountPercent ? <div className="text-[12px] text-muted">−{l.discountPercent}%</div> : null}</td>
                <td className="tabular py-2.5 pl-2 text-right font-medium">{formatCents(l.totalCents)}<span className="text-[12px] font-normal text-muted">{INTERVAL_SUFFIX[l.interval]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ml-auto max-w-sm space-y-3 text-[14px]" aria-label="Totalen">
        {intervals.map((k) => (
          <div key={k}>
            {intervals.length > 1 && <div className="font-medium text-accent">{INTERVAL_LABEL[k]}</div>}
            <div className="flex justify-between"><span>Subtotaal excl. btw</span><span className="tabular">{formatCents(s.totals[k].subtotal)}</span></div>
            {Object.entries(s.totals[k].vatByRate).map(([rate, c]) => <div key={rate} className="flex justify-between text-muted"><span>Btw {rate}%</span><span className="tabular">{formatCents(c)}</span></div>)}
            <div className="flex justify-between font-semibold"><span>Totaal incl. btw</span><span className="tabular">{formatCents(s.totals[k].total)}</span></div>
          </div>
        ))}
        {q.status !== "ACCEPTED" && s.totals.optionalCents > 0 && <p className="text-[12.5px] text-muted">Optionele onderdelen ({formatCents(s.totals.optionalCents)} excl. btw) zijn niet meegeteld.</p>}
        <p className="text-[12.5px] text-muted">Betaaltermijn {s.paymentTermDays} dagen.</p>
      </div>

      {s.terms && (
        <details className="rounded-md border border-border p-3 text-[13.5px]">
          <summary className="cursor-pointer font-medium">Voorwaarden</summary>
          <p className="mt-2 whitespace-pre-wrap text-muted">{s.terms}</p>
        </details>
      )}

      {["SENT", "VIEWED"].includes(q.status) && !revising && (
        <section className="border-t border-border pt-5" aria-labelledby="respond">
          <h2 id="respond" className="mb-3 text-lg font-semibold">Akkoord?</h2>
          <RespondForm token={token} lines={s.lines.map((l) => ({ id: l.id, description: l.description, totalCents: l.totalCents, vatRate: l.vatRate, interval: l.interval, optional: l.optional, selected: l.selected }))} />
        </section>
      )}

      <footer className="border-t border-border pt-4 text-[12.5px] text-muted">
        Vragen? Neem contact op met {s.owner?.name ?? s.from.name}{s.owner?.email ? <> via <a className="text-accent hover:underline" href={`mailto:${s.owner.email}`}>{s.owner.email}</a></> : s.from.email ? <> via <a className="text-accent hover:underline" href={`mailto:${s.from.email}`}>{s.from.email}</a></> : null}{s.from.phone ? ` of ${s.from.phone}` : ""}.
      </footer>
    </article>
  );
}
