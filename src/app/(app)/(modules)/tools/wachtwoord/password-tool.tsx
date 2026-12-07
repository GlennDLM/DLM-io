"use client";

import { useEffect, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Checkbox, Segmented } from "@/components/ui/controls";
import { useToast } from "@/components/ui/toast";
import { generatePassphrase, generatePassword } from "@/lib/tools";

/** Cryptografisch willekeurig getal 0..n-1 (zonder afrondingsvoorkeur). */
const rand = (n: number) => { const max = Math.floor(0x100000000 / n) * n; const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= max); return a[0] % n; };

export function PasswordTool() {
  const [mode, setMode] = useState<"wachtwoord" | "wachtzin">("wachtwoord");
  const [length, setLength] = useState(20);
  const [opts, setOpts] = useState({ upper: true, digits: true, symbols: true });
  const [words, setWords] = useState(4);
  const [value, setValue] = useState("");
  const toast = useToast();
  const make = () => setValue(mode === "wachtwoord" ? generatePassword(length, opts, rand) : generatePassphrase(words, rand));
  useEffect(make, [mode, length, opts, words]);
  return (
    <Card className="max-w-2xl">
      <CardHeader title="Genereren" description="Wordt alleen in je browser gemaakt; er wordt niets opgeslagen of verstuurd. Bewaar wachtwoorden in de wachtwoordmanager." />
      <div className="space-y-4 px-5 pb-5">
        <Segmented label="Soort" value={mode} onChange={setMode} options={[{ value: "wachtwoord", label: "Wachtwoord" }, { value: "wachtzin", label: "Wachtzin" }]} />
        {mode === "wachtwoord" ? (
          <div className="space-y-3">
            <label className="block text-[13px] font-medium">Lengte: {length}<input type="range" min={12} max={48} value={length} onChange={(e) => setLength(Number(e.target.value))} className="mt-1 block w-full accent-[var(--accent)]" aria-label="Lengte" /></label>
            <div className="flex flex-wrap gap-4">
              <Checkbox label="Hoofdletters" checked={opts.upper} onChange={(e) => setOpts((o) => ({ ...o, upper: e.target.checked }))} />
              <Checkbox label="Cijfers" checked={opts.digits} onChange={(e) => setOpts((o) => ({ ...o, digits: e.target.checked }))} />
              <Checkbox label="Symbolen" checked={opts.symbols} onChange={(e) => setOpts((o) => ({ ...o, symbols: e.target.checked }))} />
            </div>
          </div>
        ) : (
          <label className="block text-[13px] font-medium">Aantal woorden: {words}<input type="range" min={3} max={8} value={words} onChange={(e) => setWords(Number(e.target.value))} className="mt-1 block w-full accent-[var(--accent)]" aria-label="Aantal woorden" /></label>
        )}
        <output aria-label="Gegenereerd wachtwoord" className="block break-all rounded-md bg-surface-2 p-3 font-mono text-[15px]">{value}</output>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => navigator.clipboard.writeText(value).then(() => toast("Gekopieerd.", "success"))}><Copy className="size-4" />Kopiëren</Button>
          <Button size="sm" variant="secondary" onClick={make}><RefreshCw className="size-4" />Nieuw</Button>
        </div>
      </div>
    </Card>
  );
}
