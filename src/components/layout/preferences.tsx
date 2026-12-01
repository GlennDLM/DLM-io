"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * Persoonlijke weergavevoorkeuren. Fase 1: bewaard in de browser.
 * Fase 3: per gebruiker opgeslagen in de database (zelfde interface).
 */
export type Theme = "system" | "light" | "dark";
/** Persoonlijke kleurindeling (sidebar + accent). Dienstkleuren blijven altijd gelijk. */
export type Scheme = "prussian" | "raspberry" | "dusk" | "peach" | "linen";
export const SCHEMES: { value: Scheme; label: string; sidebar: string; accent: string }[] = [
  { value: "prussian", label: "Prussian", sidebar: "#0E1428", accent: "#AA3365" },
  { value: "raspberry", label: "Raspberry", sidebar: "#871247", accent: "#E26D5A" },
  { value: "dusk", label: "Dusk", sidebar: "#384A75", accent: "#F0EEE8" },
  { value: "peach", label: "Peach", sidebar: "#E26D5A", accent: "#0E1428" },
  { value: "linen", label: "Linen", sidebar: "#F0EEE8", accent: "#871247" },
];
type Prefs = { theme: Theme; scheme: Scheme; showPlanned: boolean; sidebarCollapsed: boolean };
// Standaard alleen werkende onderdelen in het menu (klein en behapbaar).
const DEFAULTS: Prefs = { theme: "system", scheme: "prussian", showPlanned: false, sidebarCollapsed: false };

type Ctx = Prefs & {
  setTheme: (t: Theme) => void;
  setScheme: (s: Scheme) => void;
  setShowPlanned: (v: boolean) => void;
  toggleSidebar: () => void;
};
const PrefsContext = createContext<Ctx | null>(null);

function applyScheme(sc: Scheme) {
  if (sc === "prussian") delete document.documentElement.dataset.scheme;
  else document.documentElement.dataset.scheme = sc;
}

function applyTheme(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("dlm-prefs-v2") || "{}");
      const theme = (localStorage.getItem("dlm-theme") as Theme) || "system";
      const scheme = (localStorage.getItem("dlm-scheme") as Scheme) || "prussian";
      const { showPlanned, sidebarCollapsed } = stored;
      setPrefs({ theme, scheme, showPlanned: showPlanned ?? DEFAULTS.showPlanned, sidebarCollapsed: sidebarCollapsed ?? DEFAULTS.sidebarCollapsed });
    } catch {}
  }, []);

  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      try {
        const { theme, scheme, ...rest } = next;
        localStorage.setItem("dlm-prefs-v2", JSON.stringify(rest));
        localStorage.setItem("dlm-theme", theme);
        localStorage.setItem("dlm-scheme", scheme);
      } catch {}
      return next;
    });
  }, []);

  useEffect(() => {
    if (prefs.theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => applyTheme("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [prefs.theme]);

  const value = useMemo<Ctx>(() => ({
    ...prefs,
    setTheme: (theme) => { applyTheme(theme); update({ theme }); },
    setScheme: (scheme) => { applyScheme(scheme); update({ scheme }); },
    setShowPlanned: (showPlanned) => update({ showPlanned }),
    toggleSidebar: () => update({ sidebarCollapsed: !prefs.sidebarCollapsed }),
  }), [prefs, update]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences moet binnen <PreferencesProvider> worden gebruikt");
  return ctx;
}
