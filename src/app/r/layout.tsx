import { BrandMark, BrandPattern, Wordmark } from "@/components/brand/logo";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Rapportage", template: "%s · De Leo Media" }, robots: { index: false, follow: false }, referrer: "no-referrer" };

/** Publieke opmaak van gedeelde rapportages (voor klanten, zonder inloggen). */
export default function ReportLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-col items-center overflow-hidden bg-brand-raspberry px-3 py-8 text-text sm:px-4 sm:py-10">
      <BrandPattern className="text-brand-berry opacity-40" size={1300} />
      <a href="https://deleomedia.nl" className="relative mb-6 flex items-center gap-3 text-brand-linen sm:mb-8">
        <span className="flex size-10 items-center justify-center rounded-xl bg-brand-peach"><BrandMark className="size-6 text-brand-prussian" /></span>
        <Wordmark className="block w-[120px]" />
      </a>
      <main className="relative w-full max-w-[920px] rounded-xl border border-border bg-surface p-4 shadow-xl sm:p-8">{children}</main>
      <p className="relative mt-6 text-center text-[12px] text-brand-linen/70">Vertrouwelijk. Deze rapportage is alleen bedoeld voor de ontvanger.</p>
    </div>
  );
}
