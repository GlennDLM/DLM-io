"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { TextAreaField, TextField } from "@/components/ui/field";
import { seoCheck } from "@/lib/tools";

const TONE = { goed: "success", kort: "warning", "te lang": "danger", leeg: "neutral" } as const;
const cut = (s: string, max: number) => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s);

export function SeoPreview() {
  const [url, setUrl] = useState("https://www.deleomedia.nl/diensten/webdesign");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const c = seoCheck(title, desc);
  let crumbs = url;
  try { const u = new URL(url); crumbs = [u.host, ...u.pathname.split("/").filter(Boolean)].join(" › "); } catch { /* ongeldig */ }
  return (
    <div className="grid gap-5 xl:grid-cols-2">
      <Card>
        <CardHeader title="Invoer" description="Richtlijn: titel tot ±580 pixels (≈ 55–60 tekens), beschrijving tot ±920 pixels (≈ 150–160 tekens)." />
        <div className="space-y-4 px-5 pb-5">
          <TextField label="URL" value={url} onChange={(e) => setUrl(e.target.value)} />
          <div>
            <TextField label="Metatitel" value={title} onChange={(e) => setTitle(e.target.value)} />
            <p className="mt-1 flex items-center gap-2 text-xs text-muted"><Badge tone={TONE[c.title.state as keyof typeof TONE]}>{c.title.state}</Badge>{c.title.chars} tekens · ±{c.title.pixels} px</p>
          </div>
          <div>
            <TextAreaField label="Metabeschrijving" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
            <p className="mt-1 flex items-center gap-2 text-xs text-muted"><Badge tone={TONE[c.desc.state as keyof typeof TONE]}>{c.desc.state}</Badge>{c.desc.chars} tekens · ±{c.desc.pixels} px</p>
          </div>
        </div>
      </Card>
      <Card className="h-fit">
        <CardHeader title="Voorbeeld in Google" description="Benadering; Google kan teksten zelf aanpassen." />
        <div className="px-5 pb-5" aria-label="Google-voorbeeld">
          <div className="rounded-lg border border-border bg-white p-4 font-[arial,sans-serif] text-[#202124]">
            <p className="truncate text-[12px] text-[#4d5156]">{crumbs}</p>
            <p className="mt-1 text-[20px] leading-tight text-[#1a0dab]">{title ? cut(title, 62) : "Metatitel"}</p>
            <p className="mt-1 text-[14px] leading-snug text-[#4d5156]">{desc ? cut(desc, 158) : "Metabeschrijving van de pagina."}</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
