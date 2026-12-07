import { quotePdf } from "@/server/quote-pdf";
import { publicQuote } from "@/server/quotes";

export const dynamic = "force-dynamic";

/** PDF voor de klant: altijd de verstuurde (of geaccepteerde) bevroren versie. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const pub = await publicQuote(token);
  if (!pub) return new Response("Offerte niet gevonden", { status: 404 });
  const pdf = await quotePdf(pub.snapshot);
  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Offerte ${pub.snapshot.code}.pdf"`,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex",
    },
  });
}
