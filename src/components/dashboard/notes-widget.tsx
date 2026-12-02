"use client";

import { useEffect, useRef, useState } from "react";
import { savePersonalNotes } from "@/server/notes-actions";

/** Notitieblok dat automatisch opslaat (1 seconde na het typen). */
export function NotesWidget({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (timer.current) clearTimeout(timer.current);
    setStatus("saving");
    timer.current = setTimeout(async () => {
      const r = await savePersonalNotes(text);
      setStatus(r.ok ? "saved" : "error");
    }, 1000);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [text]);
  return (
    <div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} maxLength={10000} aria-label="Persoonlijke notities"
        placeholder="Alleen voor jou zichtbaar. Bijv. to-do's, ideeën of geheugensteuntjes."
        className="w-full resize-y rounded-md border border-border bg-surface-2/40 px-3 py-2 text-sm placeholder:text-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-ring" />
      <p className="mt-1 h-4 text-right text-[11.5px] text-subtle" aria-live="polite">
        {status === "saving" ? "Opslaan…" : status === "saved" ? "Opgeslagen" : status === "error" ? "Opslaan mislukt" : ""}
      </p>
    </div>
  );
}
