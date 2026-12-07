"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, ExternalLink, PanelLeftClose, PanelLeftOpen, Wrench, X } from "lucide-react";
import { usePreferences } from "./preferences";
import { NAV_FOOTER, NAV_MAIN, canSee, findTopLevel, type NavModule } from "@/lib/navigation";
import { iconFor, ICONS } from "@/lib/icons";
import { cn } from "@/lib/cn";
import { BrandMark, Wordmark } from "@/components/brand/logo";
import type { SidebarTool } from "./types";

const itemBase = "group relative flex h-10 items-center gap-3 rounded-lg text-[14px] transition-colors";

/**
 * Sidebar: bewust klein. Toont standaard alleen onderdelen die werken; geplande
 * hoofdonderdelen zijn via het gebruikersmenu zichtbaar te maken. Subonderdelen
 * staan niet in de sidebar maar binnen het hoofdonderdeel.
 */
export function Sidebar({ mobileOpen, onCloseMobile, tools, permissions }: { mobileOpen: boolean; onCloseMobile: () => void; tools: SidebarTool[]; permissions: string[] }) {
  const { sidebarCollapsed: collapsed, toggleSidebar, showPlanned } = usePreferences();
  const pathname = usePathname();
  const active = findTopLevel(pathname);
  const narrow = collapsed && !mobileOpen; // op mobiel altijd volledige breedte
  const [toolsOpen, setToolsOpen] = useState(false);

  const perms = new Set(permissions);
  const visible = (list: NavModule[]) =>
    list.filter((x) => canSee(x, (p) => perms.has(p)) && (showPlanned || x.status === "beschikbaar" || x.key === active?.key));

  const renderItem = (mod: NavModule) => {
    const Icon = ICONS[mod.icon];
    const isActive = active?.key === mod.key;
    const planned = mod.status === "gepland";
    return (
      <li key={mod.key}>
        <Link href={mod.href} onClick={onCloseMobile} aria-current={isActive ? "page" : undefined}
          title={narrow ? `${mod.label}${planned ? " (nog niet beschikbaar)" : ""}` : undefined}
          className={cn(itemBase, narrow ? "justify-center px-0" : "px-3",
            isActive ? "bg-sidebar-active font-medium text-sidebar-fg-strong before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r before:bg-sidebar-indicator"
              : planned ? "text-sidebar-subtle hover:bg-sidebar-hover hover:text-sidebar-fg"
              : "text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong")}>
          <Icon className="size-[18px] shrink-0" aria-hidden />
          {!narrow && <span className="flex-1 truncate">{mod.label}</span>}
          {!narrow && planned && <span className="size-1.5 rounded-full bg-sidebar-subtle/60" aria-label="nog niet beschikbaar" />}
        </Link>
      </li>
    );
  };

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onCloseMobile} aria-hidden />}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar text-sidebar-fg transition-[width,transform] duration-150",
          narrow ? "lg:w-[72px]" : "lg:w-[248px]",
          "w-[272px] lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        {/* Logoblok */}
        <div className={cn("flex shrink-0 items-center pb-6 pt-5", narrow ? "justify-center px-0" : "justify-between px-5")}>
          <Link href="/" className="flex min-w-0 items-center gap-3" onClick={onCloseMobile} aria-label="De Leo Media Workspace – naar dashboard">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-logo-bg">
              <BrandMark className="size-6 text-logo-fg" />
            </span>
            {!narrow && (
              <span className="min-w-0 text-sidebar-fg-strong">
                <Wordmark className="block w-[112px]" />
                <span className="mt-0.5 block text-[12px] text-sidebar-fg">Workspace</span>
              </span>
            )}
          </Link>
          <button onClick={onCloseMobile} className="rounded-md p-1.5 text-sidebar-fg hover:bg-sidebar-hover lg:hidden" aria-label="Menu sluiten">
            <X className="size-4" />
          </button>
        </div>

        <nav aria-label="Hoofdmenu" className="flex flex-1 flex-col overflow-y-auto overflow-x-hidden px-3">
          <ul className="space-y-1">
            {visible(NAV_MAIN).map(renderItem)}

            {tools.length > 0 && perms.has("tools.bekijken") && (
              <li>
                <button type="button" onClick={() => (narrow ? toggleSidebar() : setToolsOpen((o) => !o))} aria-expanded={!narrow && toolsOpen}
                  title={narrow ? "Tools" : undefined}
                  className={cn(itemBase, "w-full text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong", narrow ? "justify-center px-0" : "px-3")}>
                  <Wrench className="size-[18px] shrink-0" aria-hidden />
                  {!narrow && <span className="flex-1 text-left">Tools</span>}
                  {!narrow && (toolsOpen ? <ChevronDown className="size-4 text-sidebar-subtle" aria-hidden /> : <ChevronRight className="size-4 text-sidebar-subtle" aria-hidden />)}
                </button>
                {!narrow && toolsOpen && (
                  <ul className="mt-1 space-y-0.5 pl-9">
                    {(tools.some((t) => t.favorite) ? tools.filter((t) => t.favorite) : tools).slice(0, 8).map((t) => {
                      const Icon = iconFor(t.icon);
                      const cls = "group flex h-8 items-center gap-2 rounded-md px-2 text-[13px] text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong";
                      const body = <><Icon className="size-4 shrink-0" aria-hidden /><span className="flex-1 truncate">{t.name}</span>{t.external && <ExternalLink className="size-3 text-sidebar-subtle opacity-0 group-hover:opacity-100" aria-label="opent in nieuw tabblad" />}</>;
                      return (
                        <li key={t.id}>
                          {t.external
                            ? <a href={t.href} target="_blank" rel="noopener noreferrer" title={t.description ?? undefined} className={cls}>{body}</a>
                            : <Link href={t.href} onClick={onCloseMobile} title={t.description ?? undefined} className={cls}>{body}</Link>}
                        </li>
                      );
                    })}
                    <li><Link href="/tools" onClick={onCloseMobile} className="flex h-8 items-center gap-2 rounded-md px-2 text-[13px] font-medium text-sidebar-fg hover:bg-sidebar-hover hover:text-sidebar-fg-strong">Alle tools →</Link></li>
                  </ul>
                )}
              </li>
            )}
          </ul>

          <ul className="mt-auto space-y-1 pb-3 pt-6">
            {visible(NAV_FOOTER).map(renderItem)}
            <li className="hidden lg:block">
              <button onClick={toggleSidebar} aria-label={narrow ? "Menu uitklappen" : "Menu inklappen"}
                className={cn(itemBase, "w-full text-sidebar-subtle hover:bg-sidebar-hover hover:text-sidebar-fg", narrow ? "justify-center px-0" : "px-3")}>
                {narrow ? <PanelLeftOpen className="size-[18px]" /> : <><PanelLeftClose className="size-[18px]" /><span>Inklappen</span></>}
              </button>
            </li>
          </ul>
        </nav>
      </aside>
    </>
  );
}
