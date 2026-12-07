import { BrandMark, BrandPattern, Wordmark } from "@/components/brand/logo";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Offerte", template: "%s · De Leo Media" }, robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Publieke opmaak van de offertepagina's (voor klanten, zonder inloggen). */
export default function QuoteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-col items-center overflow-hidden bg-brand-raspberry px-4 py-10 text-text">
      <BrandPattern className="text-brand-berry opacity-40" size={1300} />
      <a href="https://deleomedia.nl" className="relative mb-8 flex items-center gap-3 text-brand-linen">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-peach"><BrandMark className="size-6 text-brand-prussian" /></span>
        <Wordmark className="block w-[120px]" />
      </a>
      <main className="relative w-full max-w-[820px] rounded-xl border border-border bg-surface p-5 shadow-xl sm:p-8">{children}</main>
      <p className="relative mt-6 text-center text-[12px] text-brand-linen/70">Alle bedragen in euro. Je acceptatie wordt vastgelegd met naam, datum en tijd.</p>
    </div>
  );
}
