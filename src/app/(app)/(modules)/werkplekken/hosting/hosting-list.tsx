import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { formatCents } from "@/lib/format";
import { HOSTING_KIND, HOSTING_STATUS } from "@/lib/hosting";
import type { HostingRow } from "@/server/hosting";
import { CheckBadge, Money, RenewalCell } from "./hosting-ui";

/** Compacte lijst voor de klantkaart en de websitekaart. */
export function HostingList({ rows, finance, label }: { rows: HostingRow[]; finance: boolean; label: string }) {
  const running = rows.filter((r) => r.status !== "ENDED");
  const price = Math.round(running.reduce((s, r) => s + r.monthlyPrice, 0));
  const cost = Math.round(running.reduce((s, r) => s + r.monthlyCost, 0));
  return (
    <>
      <ul className="divide-y divide-border border-t border-border" aria-label={label}>
        {rows.map((r) => (
          <li key={r.id} className="grid gap-1 px-5 py-2.5 text-[13px] sm:grid-cols-[1fr_8rem_9rem_7rem] sm:items-center sm:gap-3">
            <span className="min-w-0">
              <Link href={`/werkplekken/hosting/${r.id}`} className="block truncate font-medium hover:text-accent">{r.name}</Link>
              <span className="block truncate text-xs text-muted">{[HOSTING_KIND[r.kind].label, r.provider, r.plan].filter(Boolean).join(" · ")}</span>
            </span>
            <RenewalCell r={r} />
            <Money cents={r.priceCents} interval={r.interval} />
            <span className="flex gap-1.5 sm:justify-end">{r.status !== "ACTIVE" ? <Badge tone={HOSTING_STATUS[r.status].tone}>{HOSTING_STATUS[r.status].label}</Badge> : <CheckBadge state={r.checkState} />}</span>
          </li>
        ))}
      </ul>
      {price > 0 && <p className="border-t border-border px-5 py-2.5 text-xs text-muted">Samen {formatCents(price)} per maand{finance ? ` · kosten ${formatCents(cost)} · marge ${formatCents(price - cost)}` : ""} (excl. btw, lopende posten)</p>}
    </>
  );
}
