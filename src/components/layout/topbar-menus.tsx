"use client";

import { Bell, BellOff, Building2, ListPlus, Palette, Plus, Settings, SquareCheckBig, Timer, UserRound, Wrench } from "lucide-react";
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
export function QuickActions() {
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
          <MenuItem icon={Timer} disabled hint="fase 7">Losse uren registreren</MenuItem>
          <MenuItem icon={SquareCheckBig} disabled hint="fase 5">Nieuwe taak</MenuItem>
          <MenuItem icon={Building2} disabled hint="fase 4">Nieuwe klant</MenuItem>
          <MenuItem icon={ListPlus} disabled hint="fase 9">Nieuwe lead</MenuItem>
          <MenuSeparator />
          <MenuItem icon={Wrench} href="/instellingen#tools" onSelect={close}>Tool toevoegen</MenuItem>
          <MenuItem icon={Settings} href="/instellingen" onSelect={close}>Bedrijfsgegevens bewerken</MenuItem>
        </>
      )}
    </Dropdown>
  );
}

/** Meldingencentrum. Meldingen worden gegenereerd vanaf fase 5; tot die tijd een eerlijke lege toestand. */
export function NotificationCenter() {
  return (
    <Dropdown label="Meldingen" width="w-80" trigger={({ open, toggle }) => (
      <Tooltip content="Meldingen" side="bottom">
        <button onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label="Meldingen" className={iconBtn}><Bell className="size-4" /></button>
      </Tooltip>
    )}>
      <div className="flex items-center justify-between px-2.5 pb-1 pt-1.5">
        <p className="text-[13px] font-semibold text-text">Meldingen</p>
      </div>
      <div className="flex flex-col items-center px-4 py-8 text-center">
        <span className="mb-2 flex size-9 items-center justify-center rounded-full bg-surface-2 text-muted"><BellOff className="size-4" /></span>
        <p className="text-[13px] font-medium text-text">Geen meldingen</p>
        <p className="mt-0.5 text-xs text-muted">Toewijzingen, @vermeldingen en deadlines verschijnen hier vanaf fase 5.</p>
      </div>
    </Dropdown>
  );
}

/** Gebruikersmenu met persoonlijke voorkeuren. Account en uitloggen volgen in fase 2. */
export function UserMenu({ showDesignLink }: { showDesignLink: boolean }) {
  const { theme, setTheme, scheme, setScheme, showPlanned, setShowPlanned } = usePreferences();
  return (
    <Dropdown label="Gebruikersmenu" width="w-72" trigger={({ open, toggle }) => (
      <button onClick={toggle} aria-expanded={open} aria-haspopup="menu" aria-label="Gebruikersmenu"
        className={cn("flex size-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted hover:text-text", open && "ring-2 ring-ring")}>
        <UserRound className="size-4" />
      </button>
    )}>
      {(close) => (
        <>
          <div className="px-2.5 pb-2 pt-1.5">
            <p className="text-[13px] font-medium text-text">Niet ingelogd</p>
            <p className="text-xs text-muted">Accounts, profiel en uitloggen volgen in fase 2.</p>
          </div>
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
          <MenuItem icon={Settings} href="/instellingen" onSelect={close}>Instellingen</MenuItem>
          {showDesignLink && <MenuItem icon={Palette} href="/ontwerp" onSelect={close}>Designsysteem & ontwerpen</MenuItem>}
        </>
      )}
    </Dropdown>
  );
}

