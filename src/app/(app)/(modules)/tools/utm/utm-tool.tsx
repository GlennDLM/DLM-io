"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { buildUtmUrl } from "@/lib/tools";

const PRESETS = [
  { label: "Facebook/Instagram advertentie", source: "facebook", medium: "paid_social" },
  { label: "Google Ads", source: "google", medium: "cpc" },
  { label: "Nieuwsbrief", source: "nieuwsbrief", medium: "email" },
  { label: "LinkedIn (organisch)", source: "linkedin", medium: "social" },
  { label: "QR-code / drukwerk", source: "qr", medium: "offline" },
];

export function UtmTool() {
  const [v, setV] = useState({ url: "", source: "", medium: "", campaign: "", term: "", content: "" });
  const toast = useToast();
  const result = v.url && v.source && v.medium && v.campaign ? buildUtmUrl(v.url, v) : null;
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Link samenstellen" description="Bron, medium en campagne zijn verplicht. Spaties worden underscores, alles in kleine letters." />
        <div className="space-y-4 px-5 pb-5">
          <TextField label="Website-adres" value={v.url} onChange={set("url")} placeholder="https://klant.nl/actie" required />
          <div className="flex flex-wrap gap-1.5">{PRESETS.map((p) => <button key={p.label} type="button" onClick={() => setV((s) => ({ ...s, source: p.source, medium: p.medium }))} className="rounded-md border border-border px-2.5 py-1 text-[12.5px] text-muted hover:text-text">{p.label}</button>)}</div>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Bron (utm_source)" value={v.source} onChange={set("source")} required />
            <TextField label="Medium (utm_medium)" value={v.medium} onChange={set("medium")} required />
            <TextField label="Campagne (utm_campaign)" value={v.campaign} onChange={set("campaign")} required />
            <TextField label="Zoekwoord (utm_term)" value={v.term} onChange={set("term")} />
            <TextField label="Inhoud (utm_content)" value={v.content} onChange={set("content")} />
          </div>
        </div>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Resultaat" />
        <div className="space-y-3 px-5 pb-5">
          {result ? (
            <>
              <output aria-label="UTM-link" className="block break-all rounded-md bg-surface-2 p-3 font-mono text-[13px]">{result}</output>
              <Button size="sm" onClick={() => navigator.clipboard.writeText(result).then(() => toast("Link gekopieerd.", "success"))}><Copy className="size-4" />Kopiëren</Button>
            </>
          ) : <p className="text-sm text-muted">{v.url && !buildUtmUrl(v.url, { source: "x", medium: "x", campaign: "x" }) ? "Dit is geen geldige website (alleen http/https)." : "Vul website, bron, medium en campagne in."}</p>}
        </div>
      </Card>
    </div>
  );
}
