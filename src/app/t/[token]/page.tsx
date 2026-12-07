import { cookies } from "next/headers";
import { Download, FileText, Lock } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { formatBytes, formatDateTime } from "@/lib/format";
import { hasPasswordCookie, passwordCookieName, publicTransfer } from "@/server/transfers";
import { UnlockForm } from "./unlock-form";

export const metadata = { title: "Bestanden downloaden", referrer: "no-referrer" };

function Message({ title, text }: { title: string; text: string }) {
  return (<div className="space-y-2 text-center"><h1 className="text-xl font-semibold">{title}</h1><p className="text-[14px] text-muted">{text}</p></div>);
}

export default async function PublicTransferPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const t = await publicTransfer(token);
  if (!t) return <Message title="Link niet gevonden" text="Controleer of je de volledige link hebt geopend. Neem anders contact op met degene die de bestanden heeft gedeeld." />;
  if (t.status === "REVOKED") return <Message title="Deze link is ingetrokken" text="De bestanden zijn niet meer beschikbaar. Neem contact op met De Leo Media als je ze nog nodig hebt." />;
  if (t.status === "EXPIRED") return <Message title="Deze link is verlopen" text="De bestanden zijn automatisch verwijderd. Neem contact op met De Leo Media als je ze nog nodig hebt." />;

  const header = (
    <div className="mb-5 space-y-1">
      <p className="text-[13px] text-muted">{t.sender.name} heeft bestanden met je gedeeld</p>
      <h1 className="text-xl font-semibold">{t.title || "Bestanden"}</h1>
      <p className="text-[13px] text-muted">{t.files.length} bestand{t.files.length === 1 ? "" : "en"} · {formatBytes(Number(t.totalBytes))} · beschikbaar tot {formatDateTime(t.expiresAt)}</p>
    </div>
  );
  if (t.passwordHash && !hasPasswordCookie(t.id, (await cookies()).get(passwordCookieName(t.id))?.value)) {
    return (<>{header}<p className="mb-4 flex items-center gap-2 text-[14px]"><Lock className="size-4" />Deze bestanden zijn beveiligd met een wachtwoord.</p><UnlockForm token={token} /></>);
  }
  return (
    <>
      {header}
      {t.message && <p className="mb-5 whitespace-pre-wrap rounded-md bg-surface-2 p-3 text-[14px]">{t.message}</p>}
      <ul className="divide-y divide-border rounded-md border border-border" aria-label="Bestanden">
        {t.files.map((f) => (
          <li key={f.id} className="flex items-center gap-3 px-3 py-2.5">
            <FileText className="size-4 shrink-0 text-muted" />
            <span className="min-w-0 flex-1"><span className="block truncate text-[14px]">{f.name}</span><span className="text-[12px] text-muted">{formatBytes(Number(f.size))}</span></span>
            <a href={`/t/${token}/d/${f.id}`} className={buttonClasses("secondary", "sm")} aria-label={`${f.name} downloaden`} rel="nofollow"><Download className="size-4" />Downloaden</a>
          </li>
        ))}
      </ul>
    </>
  );
}
