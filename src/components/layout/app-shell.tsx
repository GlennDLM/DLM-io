"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { Sidebar } from "./sidebar";
import { CommandSearch } from "./command-search";
import { NotificationCenter, QuickActions, UserMenu } from "./topbar-menus";
import { PreferencesProvider, usePreferences } from "./preferences";
import { ToastProvider } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import type { ShellUser, SidebarTool } from "./types";
import type { Preferences } from "@/lib/preferences";
import type { RunningTimerInfo } from "@/server/hours";
import { TopbarTimer } from "@/app/(app)/(modules)/uren/time-ui";

type Props = { children: ReactNode; tools: SidebarTool[]; envLabel: string | null; showDesignLink: boolean; user: ShellUser; preferences: Preferences; timer?: RunningTimerInfo };

export function AppShell(props: Props) {
  return (
    <PreferencesProvider initial={props.preferences}>
      <ToastProvider>
        <Shell {...props} />
      </ToastProvider>
    </PreferencesProvider>
  );
}

function Shell({ children, tools, envLabel, showDesignLink, user, timer = null }: Props) {
  const { sidebarCollapsed } = usePreferences();
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  return (
    <>
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-surface focus:px-3 focus:py-2">Naar inhoud</a>
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} tools={tools} permissions={user.permissions} />
      <div className={cn("flex min-h-full flex-col transition-[padding] duration-150", sidebarCollapsed ? "lg:pl-[72px]" : "lg:pl-[248px]")}>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-border bg-surface/90 px-3 backdrop-blur sm:gap-3 sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Menu openen">
            <Menu className="size-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center"><CommandSearch tools={tools} /></div>
          {envLabel && (
            <span className="hidden rounded-full border border-warning/30 bg-warning-soft px-2 py-0.5 text-[11px] font-medium text-warning md:inline">{envLabel}</span>
          )}
          <TopbarTimer timer={timer} canLog={user.permissions.includes("uren.aanmaken")} />
          <QuickActions permissions={user.permissions} />
          <NotificationCenter />
          <UserMenu showDesignLink={showDesignLink} user={user} />
        </header>
        <main id="inhoud" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </>
  );
}
