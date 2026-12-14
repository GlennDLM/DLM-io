"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, BellOff, Building2, FileBarChart, Clock, FileSignature, FileText, FolderKanban, Globe, ListPlus, Server, LogOut, Palette, Plus, Settings, SquareCheckBig, Timer, UserCog, UserPlus, Wrench } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { logout } from "@/server/auth/actions";
import { markRead } from "@/app/(app)/(modules)/meldingen/actions";
import type { ShellUser } from "./types";
import { Dropdown, MenuItem, MenuLabel, MenuSeparator } from "@/components/ui/dropdown-menu";
import { Segmented, Switch } from "@/components/ui/controls";
import { Tooltip } from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { SCHEMES, usePreferences, type Theme } from "./preferences";

const iconBtn = "flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text";

/**
 * Snelle acties. Alleen acties die werken zijn klikbaar; geplande acties staan
 * zichtbaar uitgeschakeld met hun fase (masterplan-regel 26).
 */
export function QuickActions({ permissions }: { permissions: string[] }) {
  const has = (p: string) => permissions.includes(p);
  return (
    <Dropdown label="Snelle acties" width="w-64" trigger={({ open, toggle }) => (
      <button onClick={toggle} aria-expanded={open} aria-haspopup="menu"
        className="flex h-9 items-center gap-1.5 rounded-md bg-accent px-2.5 text-[13px] font-medium text-accent-fg hover:bg-accent-hover sm:px-3">
        <Plus className="size-4" /><span className="hidden sm:inline">Nieuw</span>
      </button>
    )}>
      {(close) => (
        <>
          <MenuLabel>Snelle acties</MenuLabel>
          {has("losse_uren.aanmaken") && <MenuItem icon={Timer} href="/losse-uren?nieuw=1" onSelect={close}>Losse uren registreren</MenuItem>}
          {has("uren.aanmaken") && <MenuItem icon={Clock} href="/uren" onSelect={close}>Uren boeken</MenuItem>}
          {has("taken.aanmaken") && <MenuItem icon={SquareCheckBig} href="/taken?nieuw=1" onSelect={close}>Nieuwe taak</MenuItem>}
          {has("projecten.aanmaken") && <MenuItem icon={FolderKanban} href="/projecten?nieuw=1" onSelect={close}>Nieuw project</MenuItem>}
          {has("klanten.aanmaken") && <MenuItem icon={Building2} href="/klanten?nieuw=1" onSelect={close}>Nieuwe klant</MenuItem>}
          {has("sales.aanmaken") && <MenuItem icon={ListPlus} href="/sales/pipeline?nieuw=1" onSelect={close}>Nieuwe lead</MenuItem>}
          {has("offertes.aanmaken") && <MenuItem icon={FileText} href="/sales/offertes/nieuw" onSelect={close}>Nieuwe offerte</MenuItem>}
          {has("contracten.aanmaken") && <MenuItem icon={FileSignature} href="/sales/contracten/nieuw" onSelect={close}>Nieuw contract</MenuItem>}
          {has("webdesign.aanmaken") && <MenuItem icon={Globe} href="/werkplekken/webdesign?nieuw=1" onSelect={close}>Nieuwe website</MenuItem>}
          {has("hosting.aanmaken") && <MenuItem icon={Server} href="/werkplekken/hosting?nieuw=1" onSelect={close}>Nieuw domein of hosting</MenuItem>}
          {has("rapportages.aanmaken") && <MenuItem icon={FileBarChart} href="/rapportages/nieuw" onSelect={close}>Nieuwe rapportage</MenuItem>}
          {(has("gebruikers.aanmaken") || has("tools.aanmaken") || has("instellingen.bewerken")) && <MenuSeparator />}
          {has("gebruikers.aanmaken") && <MenuItem icon={UserPlus} href="/team?toevoegen=1" onSelect={close}>Medewerker toevoegen</MenuItem>}
          {has("tools.aanmaken") && <MenuItem icon={Wrench} href="/instellingen#tools" onSelect={close}>Tool toevoegen</MenuItem>}
          {has("instellingen.bewerken") && <MenuItem icon={Settings} href="/instellingen" onSelect={close}>Bedrijfsgegevens bewerken</MenuItem>}
        </>
      )}
    </Dropdown>
  );
}

type Note = { id: string; title: string; body: string | null; href: string | null; read: boolean; createdAt: string; actor: { name: string; avatar: string | null } | null };

/** Meldingencentrum: laatste meldingen met teller; ververst bij openen, bij navigeren en elke minuut. */
export function NotificationCenter() {
  const [items, setItems] = useState<Note[]>([]);
  const [unread, setUnread] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const pathname = usePathname();
  const load = useCallback(() => {
    fetch("/api/meldingen", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d) return;
      setItems(d.items); setUnread(d.unread); setLoaded(true);
    }).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load, pathname]);
  useEffect(() => { const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);
  const open = (n: Note) => {
    if (!n.read) {
      void markRead(n.id).then(load);
    }
  };
  const ago = (iso: string) => {
    const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    return m < 1 ? "zojuist" : m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} d geleden`;
  };
  return (
    <Dropdown label="Meldingen" width="w-80" trigger={({ open: isOpen, toggle }) => (
      <Tooltip content="Meldingen" side="bottom">
        <button onClick={() => { if (!isOpen) load(); toggle(); }} aria-expanded={isOpen} aria-haspopup="menu" aria-label={unread ? `Meldingen (${unread} ongelezen)` : "Meldingen"} className={cn(iconBtn, "relative")}>
          <Bell className="size-4" />
          {unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold text-accent-fg tabular">{unread > 99 ? "99+" : unread}</span>}
        </button>
      </Tooltip>
    )}>
      {(close) => (
        <>
          <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
            <p className="text-[13px] font-semibold text-text">Meldingen</p>
            <Link href="/meldingen" onClick={close} className="text-xs text-accent hover:underline">Alle meldingen</Link>
          </div>
          {loaded && items.length === 0 ? (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <span className="mb-2 flex size-9 items-center justify-center rounded-full bg-surface-2 text-muted"><BellOff className="size-4" /></span>
              <p className="text-[13px] font-medium text-text">Geen meldingen</p>
              <p className="mt-0.5 text-xs text-muted">Toewijzingen, @vermeldingen en deadlines verschijnen hier.</p>
            </div>
          ) : (
            <ul className="max-h-96 overflow-y-auto" aria-label="Laatste meldingen">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.href ?? "/meldingen"} onClick={() => { void open(n); close(); }} className={cn("flex gap-2.5 rounded-md px-2.5 py-2 hover:bg-surface-2", !n.read && "bg-accent-soft/30")}>
                    <Avatar name={n.actor?.name ?? "Workspace"} src={n.actor?.avatar} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className={cn("block text-[13px] text-text", !n.read && "font-medium")}>{n.title}</span>
                      {n.body && <span className="block truncate text-xs text-muted">{n.body}</span>}
                      <span className="text-[11px] text-subtle">{ago(n.createdAt)}</span>
                    </span>
                    {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent" aria-label="ongelezen" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Dropdown>
  );
}

/** Gebruikersmenu: account, persoonlijke voorkeuren en uitloggen. */
export function UserMenu({ showDesignLink, user }: { showDesignLink: boolean; user: ShellUser }) {
  const { theme, setTheme, scheme, setScheme, showPlanned, setShowPlanned } = usePreferences();
  return (
    <Dropdown label="Gebruikersmenu" width="w-72" trigger={({ open, toggle }) => (
      <button onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label="Gebruikersmenu"
        className={cn("flex items-center rounded-full", open && "ring-2 ring-ring")}>
        <Avatar name={user.name} src={user.avatarUrl} className="size-9" />
      </button>
    )}>
      {(close) => (
        <>
          <div className="flex items-center gap-2.5 px-2.5 pb-2 pt-1.5">
            <Avatar name={user.name} src={user.avatarUrl} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium text-text">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              {user.roles.length > 0 && <p className="truncate text-[11px] text-subtle">{user.roles.join(" · ")}</p>}
            </div>
          </div>
          <MenuItem icon={UserCog} href="/account" onSelect={close}>Mijn account</MenuItem>
          <MenuSeparator />
          <MenuLabel>Persoonlijke voorkeuren</MenuLabel>
          <div className="space-y-3 px-2.5 pb-2 pt-1">
            <div>
              <p className="mb-1.5 text-[13px] text-text">Thema</p>
              <Segmented<Theme> label="Thema" value={theme} onChange={setTheme}
                options={[{ value: "system", label: "Systeem" }, { value: "light", label: "Licht" }, { value: "dark", label: "Donker" }]} />
            </div>
            <div>
              <p className="mb-1.5 text-[13px] text-text">Kleurindeling</p>
              <div role="radiogroup" aria-label="Kleurindeling" className="flex gap-2">
                {SCHEMES.map((sc) => (
                  <button key={sc.value} type="button" role="radio" aria-checked={scheme === sc.value} aria-label={sc.label} title={sc.label}
                    onClick={() => setScheme(sc.value)}
                    className={cn("relative size-8 overflow-hidden rounded-md border transition-shadow",
                      scheme === sc.value ? "border-accent ring-2 ring-ring" : "border-border hover:border-border-strong")}
                    style={{ background: sc.sidebar }}>
                    <span className="absolute bottom-1 right-1 size-2.5 rounded-full" style={{ background: sc.accent }} />
                  </button>
                ))}
              </div>
              <p className="mt-1.5 text-xs text-muted">Alleen voor jouw weergave. Dienstkleuren blijven altijd gelijk.</p>
            </div>
            <Switch checked={showPlanned} onChange={setShowPlanned} label="Geplande onderdelen tonen" description="Ook nog niet gebouwde onderdelen in het menu" />
          </div>
          <MenuSeparator />
          {showDesignLink && <MenuItem icon={Palette} href="/ontwerp" onSelect={close}>Designsysteem & ontwerpen</MenuItem>}
          <MenuSeparator />
          <form action={logout}>
            <button type="submit" role="menuitem" className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-text hover:bg-surface-2 focus:bg-surface-2 outline-none">
              <LogOut className="size-4 text-muted" />Uitloggen
            </button>
          </form>
        </>
      )}
    </Dropdown>
  );
}

