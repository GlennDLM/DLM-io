import { BrandMark, BrandPattern, Wordmark } from "@/components/brand/logo";
import { ToastProvider } from "@/components/ui/toast";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Gedeelde opmaak voor inloggen, herstel, uitnodiging en setup. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div className="flex min-h-full flex-col lg:flex-row">
        <aside className="relative flex shrink-0 flex-col justify-between overflow-hidden bg-brand-raspberry px-6 py-6 text-brand-linen lg:w-[44%] lg:px-12 lg:py-12">
          <BrandPattern className="text-brand-berry opacity-45" size={1100} />
          <div className="relative flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-brand-peach"><BrandMark className="size-6 text-brand-prussian" /></span>
            <span><Wordmark className="block w-[120px]" /><span className="text-[12px] text-brand-linen/75">Workspace</span></span>
          </div>
          <div className="relative hidden lg:block">
            <p className="max-w-sm text-3xl font-semibold leading-tight tracking-tight">De centrale werkomgeving van De Leo Media.</p>
            <p className="mt-3 max-w-sm text-sm text-brand-linen/75">Klanten, projecten, uren en rapportages op één plek.</p>
          </div>
          {env.APP_ENV !== "production" && <p className="relative mt-4 hidden text-xs text-brand-linen/60 lg:block">{env.APP_ENV === "test" ? "Testomgeving" : "Ontwikkelomgeving"}</p>}
        </aside>
        <main className="flex flex-1 items-center justify-center bg-bg px-4 py-10 sm:px-8">
          <div className="w-full max-w-[400px]">{children}</div>
        </main>
      </div>
    </ToastProvider>
  );
}
