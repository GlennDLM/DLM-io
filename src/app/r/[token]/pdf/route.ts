import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/server/auth/session";
import { reportPdf } from "@/server/report-pdf";
import { publicReport } from "@/server/reports";

export const dynamic = "force-dynamic";

/** PDF voor de klant: altijd de vaste, goedgekeurde versie achter de link. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const staff = !!(await cookies()).get(SESSION_COOKIE);
  const pub = await publicReport(token, { count: staff ? undefined : "download" });
  if (!pub) return new Response("Rapportage niet gevonden", { status: 404 });
  if (pub.state !== "ok") return new Response(pub.state === "revoked" ? "Deze link is ingetrokken" : "Deze link is verlopen", { status: 410 });
  const pdf = await reportPdf(pub.content, pub.reportId);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Rapportage ${pub.content.code}.pdf"`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
