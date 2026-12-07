import { Progress } from "@/components/ui/progress";
import { formatDateLong } from "@/lib/format";
import { onboardingProgress } from "@/lib/onboarding";
import { publicOnboarding } from "@/server/onboarding";
import { storageMode } from "@/server/storage";
import { IntakeItem } from "./intake-item";

export const metadata = { title: "Intake" };

export default async function IntakePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const o = await publicOnboarding(token);
  if (!o) {
    return (<div className="space-y-2 text-center"><h1 className="text-xl font-semibold">Intake niet gevonden</h1><p className="text-[14px] text-muted">Deze link is ongeldig of niet meer actief. Neem contact op met De Leo Media voor een nieuwe link.</p></div>);
  }
  const p = onboardingProgress(o.items);
  const categories = [...new Set(o.items.map((i) => i.category))];
  return (
    <article className="space-y-6">
      <header className="space-y-1">
        <p className="text-[13px] text-muted">Intake voor {o.client}{o.owner ? ` · je contactpersoon is ${o.owner}` : ""}</p>
        <h1 className="text-2xl font-semibold">{o.title}</h1>
        {o.dueDate && <p className="text-[13px] text-muted">Graag aanleveren vóór {formatDateLong(o.dueDate)}.</p>}
      </header>
      {o.intro && <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">{o.intro}</p>}
      {o.status === "COMPLETED"
        ? <div role="status" className="rounded-md border border-success/40 bg-success/10 p-3 text-[14px]">Alles is binnen en gecontroleerd. Bedankt! We gaan voor je aan de slag.</div>
        : <div className="rounded-md border border-border bg-surface-2/50 p-3"><Progress value={p.percent} label="Voortgang" tone={p.percent === 100 ? "success" : "accent"} />
            <p className="mt-1.5 text-[12.5px] text-muted">{p.done} van {p.total} verplichte onderdelen afgerond{p.toReview ? ` · ${p.toReview} wacht op controle door ons` : ""}.</p></div>}
      {categories.map((cat) => (
        <section key={cat} className="space-y-3" aria-label={cat}>
          <h2 className="text-[15px] font-semibold">{cat}</h2>
          {o.items.filter((i) => i.category === cat).map((i) => <IntakeItem key={i.id} token={token} item={i} uploads={storageMode() !== "none"} />)}
        </section>
      ))}
      <p className="text-[12.5px] text-muted">Vragen? Mail ons via {o.email ?? "het bekende e-mailadres"}. Je kunt deze pagina later opnieuw openen om verder te gaan.</p>
    </article>
  );
}
