"use client";
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="nl">
      <body style={{ fontFamily: "system-ui", padding: 48, textAlign: "center" }}>
        <h1 style={{ fontSize: 18 }}>De applicatie kon niet worden geladen</h1>
        <p style={{ color: "#666" }}>Probeer het over enkele ogenblikken opnieuw.</p>
        <button onClick={reset} style={{ marginTop: 16, padding: "8px 14px" }}>Opnieuw proberen</button>
      </body>
    </html>
  );
}
