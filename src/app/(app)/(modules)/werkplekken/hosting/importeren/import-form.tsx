"use client";

import { useState } from "react";
import Link from "next/link";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TextAreaField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { importHostingAction } from "../actions";

type Result = { created: number; errors: { line: number; message: string }[]; unknown: string[]; costIgnored: boolean };

export function ImportForm() {
  const toast = useToast();
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  return (
    <form className="space-y-4 px-5 pb-5" aria-label="CSV importeren" onSubmit={async (e) => {
      e.preventDefault();
      setPending(true);
      const res = await importHostingAction(text);
      setPending(false);
      toast(res.message, res.ok ? "success" : "error");
      if (res.ok && res.data) { setResult(res.data); if (res.data.created) setText(""); }
    }}>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-1.5 text-[13px] hover:bg-surface-2">
        <Upload className="size-4" />Bestand kiezen
        <input type="file" accept=".csv,text/csv,text/plain" className="sr-only" aria-label="CSV-bestand kiezen" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          if (f.size > 2_000_000) return toast("Het bestand is te groot (max. 2 MB).", "error");
          setText(await f.text());
          setResult(null);
        }} />
      </label>
      <TextAreaField label="Inhoud" rows={10} value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} className="font-mono text-[12.5px]" placeholder="soort;naam;klant;leverancier;verlengdatum;periode;verkoop" />
      <div className="flex justify-end"><Button type="submit" loading={pending} disabled={!text.trim()}>Importeren</Button></div>
      {result && (
        <div className="space-y-2 rounded-lg border border-border p-4 text-[13px]" role="status" aria-label="Resultaat import">
          <p><strong>{result.created}</strong> toegevoegd{result.errors.length ? <>, <strong>{result.errors.length}</strong> overgeslagen</> : null}. {result.created > 0 && <Link href="/werkplekken/hosting" className="text-accent hover:underline">Naar het overzicht</Link>}</p>
          {result.unknown.length > 0 && <p className="text-muted">Genegeerde kolommen: {result.unknown.join(", ")}.</p>}
          {result.costIgnored && <p className="text-muted">Inkoopprijzen zijn niet overgenomen: daarvoor is het recht op financiën nodig.</p>}
          {result.errors.length > 0 && <ul className="max-h-60 space-y-0.5 overflow-y-auto text-warning">{result.errors.map((e, i) => <li key={i}>Regel {e.line}: {e.message}</li>)}</ul>}
        </div>
      )}
    </form>
  );
}
