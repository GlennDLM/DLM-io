import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { hasPasswordCookie, passwordCookieName, presignDownload, publicTransfer, recordDownload } from "@/server/transfers";

export const dynamic = "force-dynamic";

/** Download: controleert geldigheid en wachtwoord, legt de download vast en stuurt door naar een kortlevende link. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string; fileId: string }> }) {
  const { token, fileId } = await params;
  const t = await publicTransfer(token);
  const back = NextResponse.redirect(new URL(`/t/${token}`, req.url), 303);
  if (!t || t.status !== "ACTIVE") return back;
  if (t.passwordHash && !hasPasswordCookie(t.id, (await cookies()).get(passwordCookieName(t.id))?.value)) return back;
  const file = t.files.find((f) => f.id === fileId);
  if (!file) return new NextResponse("Bestand niet gevonden", { status: 404 });
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || null;
  await recordDownload(t, file.id, ip, h.get("user-agent"));
  const url = presignDownload(file.storageKey, file.name, file.contentType);
  return NextResponse.redirect(new URL(url, req.url), { status: 302, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } });
}
