"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileSpreadsheet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";
import { CSV_COLUMNS, toCsv } from "@/lib/clients";
import type { ImportReport } from "@/server/client-import";
import { importClients } from "./actions";

const STATUS_TONE = { nieuw: "success", dubbel: "warning", fout: "danger" } as const;

/** CSV-import in twee stappen: eerst controleren (niets wordt opgeslagen), dan importeren. */
export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [pending, start] = useTransition();
  const toast = useToast();
  const router = useRouter();

  const reset = () => { setText(null); setFileName(""); setReport(null); if (input.current) input.current.value = ""; };
  const close = () => { reset(); onClose(); };

  const onFile = async (f?: File) => {
    if (!f) return;
    if (f.size > 2_000_000) { toast("Het bestand is te groot (max. 2 MB).", "error"); return; }
    const t = await f.text();
    setText(t); setFileName(f.name);
    start(async () => {
      const r = await importClients(t, false);
      if (!r.ok) { toast(r.message, "error"); return; }
      setReport(r.data ?? null);
    });
  };

  const commit = () => start(async () => {
    const r = await importClients(text!, true);
    toast(r.message, r.ok ? "success" : "error");
    if (r.ok) { close(); router.refresh(); }
  });

  const template = () => {
    const blob = new Blob([toCsv([{ name: "Voorbeeld B.V.", status: "Actief", city: "Assen", kvkNumber: "12345678", website: "voorbeeld.nl", tags: "web, seo", startDate: "01-01-2025", contactName: "Jan Jansen", contactEmail: "jan@voorbeeld.nl" }])], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "klanten-importsjabloon.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const shown = report?.rows.filter((r) => r.status !== "nieuw").slice(0, 50) ?? [];

  return (
    <Modal open={open} onClose={close} size="lg" title="Klanten importeren (CSV)"
      description="Upload een CSV-bestand (bijv. opgeslagen vanuit Excel). Eerst controleren we alles; er wordt pas iets opgeslagen als je op Importeren klikt."
      footer={<>
        <Button variant="secondary" onClick={close}>Annuleren</Button>
        <Button onClick={commit} loading={pending && !!report} disabled={!report?.valid}>
          {report?.valid ? `${report.valid} ${report.valid === 1 ? "klant" : "klanten"} importeren` : "Importeren"}
        </Button>
      </>}>
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-md border border-dashed border-border-strong p-4 sm:flex-row sm:items-center">
          <FileSpreadsheet className="size-8 shrink-0 text-subtle" aria-hidden />
          <div className="min-w-0 flex-1 text-[13px]">
            <p className="font-medium">{fileName || "Kies een CSV-bestand"}</p>
            <p className="text-muted">Puntkomma of komma, met kopregel. Herkende kolommen: {CSV_COLUMNS.filter((c) => c.key !== "number").map((c) => c.header).join(", ")}.</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={template}>Sjabloon</Button>
            <Button variant="secondary" size="sm" loading={pending && !report} onClick={() => input.current?.click()}>Bestand kiezen</Button>
          </div>
          <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="CSV-bestand" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>

        {report && (
          <div className="space-y-3 text-[13px]">
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">{report.valid} nieuw</Badge>
              {report.rows.some((r) => r.status === "dubbel") && <Badge tone="warning">{report.rows.filter((r) => r.status === "dubbel").length} bestaan al</Badge>}
              {report.rows.some((r) => r.status === "fout") && <Badge tone="danger">{report.rows.filter((r) => r.status === "fout").length} met fouten</Badge>}
              <span className="text-muted">van {report.total} regels</span>
            </div>
            {report.unknownColumns.length > 0 && <p className="text-muted">Niet herkend en genegeerd: {report.unknownColumns.join(", ")}</p>}
            {shown.length > 0 && (
              <ul className="max-h-56 divide-y divide-border overflow-y-auto rounded-md border border-border" aria-label="Regels die niet worden geïmporteerd">
                {shown.map((r) => (
                  <li key={r.line} className="flex items-start gap-3 px-3 py-2">
                    <span className="tabular w-14 shrink-0 text-muted">Regel {r.line}</span>
                    <span className="min-w-0 flex-1"><span className="font-medium">{r.name || "(geen naam)"}</span> <span className="text-muted">– {r.message}</span></span>
                    <Badge tone={STATUS_TONE[r.status]}>{r.status === "dubbel" ? "Bestaat al" : "Fout"}</Badge>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted">Bestaande klanten worden nooit overschreven. Een contactpersoon in het bestand wordt de primaire contactpersoon.</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
