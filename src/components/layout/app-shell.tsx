"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { CommandSearch } from "./command-search";
import { ThemeToggle } from "./theme-toggle";
import { ToastProvider } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { SidebarTool } from "./types";

export function AppShell({ children, tools, envLabel }: { children: ReactNode; tools: SidebarTool[]; envLabel: string | null }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => { try { setCollapsed(localStorage.getItem("dlm-sidebar") === "collapsed"); } catch {} }, []);
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const toggle = () => setCollapsed((c) => {
    try { localStorage.setItem("dlm-sidebar", c ? "open" : "collapsed"); } catch {}
    return !c;
  });

  return (
    <ToastProvider>
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-surface focus:px-3 focus:py-2">Naar inhoud</a>
      <Sidebar collapsed={collapsed} onToggleCollapsed={toggle} mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)}
        tools={tools} showPlanned />
      <div className={cn("flex min-h-full flex-col transition-[padding] duration-150", collapsed ? "lg:pl-[60px]" : "lg:pl-[248px]")}>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/90 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="-ml-1.5 rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Menu openen">
            <Menu className="size-5" />
          </button>
          <div className="flex flex-1 items-center"><CommandSearch tools={tools} /></div>
          {envLabel && (
            <span className="hidden rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning sm:inline">{envLabel}</span>
          )}
          <ThemeToggle />
        </header>
        <main id="inhoud" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </ToastProvider>
  );
}
