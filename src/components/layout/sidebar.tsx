"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { NAV_SECTIONS, findModuleByHref } from "@/lib/navigation";
import { iconFor, ICONS } from "@/lib/icons";
import { cn } from "@/lib/cn";
import type { SidebarTool } from "./types";

export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile, tools, showPlanned }: {
  collapsed: boolean; onToggleCollapsed: () => void; mobileOpen: boolean; onCloseMobile: () => void;
  tools: SidebarTool[]; showPlanned: boolean;
}) {
  const pathname = usePathname();
  const active = findModuleByHref(pathname);
  const narrow = collapsed && !mobileOpen; // op mobiel altijd volledige breedte

  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={onCloseMobile} aria-hidden />}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex flex-col border-r border-border bg-surface transition-[width,transform] duration-150",
          narrow ? "lg:w-[60px]" : "lg:w-[248px]",
          "w-[272px] lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className={cn("flex h-14 shrink-0 items-center border-b border-border", narrow ? "justify-center px-0" : "justify-between px-4")}>
          <Link href="/" className="flex items-center gap-2.5 min-w-0" onClick={onCloseMobile}>
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-accent text-[12px] font-bold text-accent-fg">DL</span>
            {!narrow && (
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-[13.5px] font-semibold text-text">De Leo Media</span>
                <span className="block text-[11px] text-muted">Workspace</span>
              </span>
            )}
          </Link>
          <button onClick={onCloseMobile} className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Menu sluiten">
            <X className="size-4" />
          </button>
        </div>

        <nav aria-label="Hoofdmenu" className="flex-1 overflow-y-auto overflow-x-hidden py-3">
          {NAV_SECTIONS.map((section) => {
            const modules = section.modules.filter((x) => showPlanned || x.status === "beschikbaar");
            const toolsHere = section.key === "bedrijfsvoering"; // Tools-sectie direct na Bedrijfsvoering
            return (
              <div key={section.key}>
                {modules.length > 0 && (
                  <div className="mb-3">
                    {!narrow ? (
                      <p className="px-4 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-subtle">{section.label}</p>
                    ) : (
                      <div className="mx-3 mb-1 border-t border-border first:hidden" />
                    )}
                    <ul className="px-2">
                      {modules.map((mod) => {
                        const Icon = ICONS[mod.icon];
                        const isActive = active?.key === mod.key;
                        const planned = mod.status === "gepland";
                        return (
                          <li key={mod.key}>
                            <Link href={mod.href} onClick={onCloseMobile} title={narrow ? `${mod.label}${planned ? ` (fase ${mod.phase})` : ""}` : undefined}
                              aria-current={isActive ? "page" : undefined}
                              className={cn(
                                "group flex h-8 items-center gap-2.5 rounded-md text-[13px] transition-colors",
                                narrow ? "justify-center px-0" : "px-2.5",
                                isActive ? "bg-accent-soft text-accent font-medium" : planned ? "text-subtle hover:bg-surface-2 hover:text-muted" : "text-muted hover:bg-surface-2 hover:text-text",
                              )}>
                              <Icon className="size-4 shrink-0" aria-hidden />
                              {!narrow && <span className="flex-1 truncate">{mod.label}</span>}
                              {!narrow && planned && <span className="text-[10px] font-medium text-subtle tabular">F{mod.phase}</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
                {toolsHere && tools.length > 0 && (
                  <div className="mb-3">
                    {!narrow ? (
                      <p className="px-4 pb-1 text-[10.5px] font-semibold uppercase tracking-wider text-subtle">Tools</p>
                    ) : (
                      <div className="mx-3 mb-1 border-t border-border" />
                    )}
                    <ul className="px-2">
                      {tools.map((t) => {
                        const Icon = iconFor(t.icon);
                        return (
                          <li key={t.id}>
                            <a href={t.url} target="_blank" rel="noopener noreferrer" title={narrow ? t.name : t.description ?? undefined}
                              className={cn("group flex h-8 items-center gap-2.5 rounded-md text-[13px] text-muted transition-colors hover:bg-surface-2 hover:text-text", narrow ? "justify-center" : "px-2.5")}>
                              <Icon className="size-4 shrink-0" aria-hidden />
                              {!narrow && <span className="flex-1 truncate">{t.name}</span>}
                              {!narrow && <ExternalLink className="size-3 text-subtle opacity-0 group-hover:opacity-100" aria-label="opent in nieuw tabblad" />}
                            </a>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="hidden shrink-0 border-t border-border p-2 lg:block">
          <button onClick={onToggleCollapsed}
            className={cn("flex h-8 w-full items-center gap-2.5 rounded-md text-[13px] text-muted hover:bg-surface-2 hover:text-text", narrow ? "justify-center" : "px-2.5")}
            aria-label={narrow ? "Menu uitklappen" : "Menu inklappen"}>
            {narrow ? <PanelLeftOpen className="size-4" /> : <><PanelLeftClose className="size-4" /><span>Inklappen</span></>}
          </button>
        </div>
      </aside>
    </>
  );
}
