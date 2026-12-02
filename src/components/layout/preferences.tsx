"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Preferences } from "@/lib/preferences";

/**
 * Persoonlijke weergavevoorkeuren, opgeslagen per gebruiker in de database (fase 3).
 * Thema en kleurindeling staan ook in een cookie, zodat de server de juiste kleuren
 * direct meestuurt (geen flits, ook op een nieuw apparaat).
 */
export type Theme = Preferences["theme"];
export type Scheme = Preferences["scheme"];
export const SCHEMES: { value: Scheme; label: string; sidebar: string; accent: string }[] = [
  { value: "prussian", label: "Prussian", sidebar: "#0E1428", accent: "#AA3365" },
  { value: "raspberry", label: "Raspberry", sidebar: "#871247", accent: "#E26D5A" },
  { value: "dusk", label: "Dusk", sidebar: "#384A75", accent: "#F0EEE8" },
  { value: "peach", label: "Peach", sidebar: "#E26D5A", accent: "#0E1428" },
  { value: "linen", label: "Linen", sidebar: "#F0EEE8", accent: "#871247" },
];

type Ctx = Preferences & {
  setTheme: (t: Theme) => void;
  setScheme: (s: Scheme) => void;
  setShowPlanned: (v: boolean) => void;
  toggleSidebar: () => void;
  setDashboard: (d: NonNullable<Preferences["dashboard"]>) => void;
};
const PrefsContext = createContext<Ctx | null>(null);

function applyTheme(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}
function applyScheme(sc: Scheme) {
  if (sc === "prussian") delete document.documentElement.dataset.scheme;
  else document.documentElement.dataset.scheme = sc;
}
const setCookie = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`; };

export function PreferencesProvider({ children, initial }: { children: ReactNode; initial: Preferences }) {
  const [prefs, setPrefs] = useState<Preferences>(initial);
  // Direct opslaan (geen vertraging: anders gaat een wijziging vlak voor het wegnavigeren verloren),
  // in volgorde, zodat snelle opeenvolgende wijzigingen elkaar niet overschrijven.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    queue.current = queue.current
      .then(() => fetch("/api/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch), keepalive: true }))
      .catch(() => undefined);
  }, []);

  // Nieuw apparaat (nog geen cookie): voorkeuren uit de database direct toepassen en cookies zetten
  useEffect(() => {
    applyTheme(initial.theme);
    applyScheme(initial.scheme);
    if (!document.cookie.includes("dlm-theme=")) setCookie("dlm-theme", initial.theme);
    if (!document.cookie.includes("dlm-scheme=")) setCookie("dlm-scheme", initial.scheme);
  }, [initial.theme, initial.scheme]);

  useEffect(() => {
    if (prefs.theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [prefs.theme]);

  const value = useMemo<Ctx>(() => ({
    ...prefs,
    setTheme: (theme) => { applyTheme(theme); setCookie("dlm-theme", theme); update({ theme }); },
    setScheme: (scheme) => { applyScheme(scheme); setCookie("dlm-scheme", scheme); update({ scheme }); },
    setShowPlanned: (showPlanned) => update({ showPlanned }),
    toggleSidebar: () => update({ sidebarCollapsed: !prefs.sidebarCollapsed }),
    setDashboard: (dashboard) => update({ dashboard }),
  }), [prefs, update]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences moet binnen <PreferencesProvider> worden gebruikt");
  return ctx;
}
