import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";
export default function NotFound() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center px-6 py-24 text-center">
      <p className="text-sm font-medium text-accent">404</p>
      <h1 className="mt-2 text-xl font-semibold">Pagina niet gevonden</h1>
      <p className="mt-1 text-sm text-muted">Deze pagina bestaat niet of je hebt er geen toegang toe.</p>
      <Link href="/" className={buttonClasses("primary", "md", "mt-6")}>Naar dashboard</Link>
    </div>
  );
}
