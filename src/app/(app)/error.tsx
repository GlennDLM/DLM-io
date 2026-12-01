"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <Card className="mx-auto mt-10 max-w-lg px-6 py-10 text-center">
      <div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-danger-soft text-danger"><AlertTriangle className="size-5" /></div>
      <h1 className="text-base font-semibold">Er ging iets mis</h1>
      <p className="mt-1 text-sm text-muted">De pagina kon niet worden geladen. Je gegevens zijn niet verloren gegaan. Probeer het opnieuw.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-subtle">Foutcode: {error.digest}</p>}
      <Button className="mt-5" onClick={reset}>Opnieuw proberen</Button>
    </Card>
  );
}
