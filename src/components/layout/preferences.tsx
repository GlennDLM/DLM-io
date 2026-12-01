"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/**
 * Persoonlijke weergavevoorkeuren. Fase 1: bewaard in de browser.
 * Fase 3: per gebruiker opgeslagen in de database (zelfde interface).
 */
export type Theme = "system" | "light" | "dark";
type Prefs = { theme: Theme; showPlanned: boolean; sidebarCollapsed: boolean; collapsedSections: string[] };
const DEFAULTS: Prefs = { theme: "system", showPlanned: true, sidebarCollapsed: false, collapsedSections: [] };

type Ctx = Prefs & {
  setTheme: (t: Theme) => void;
  setShowPlanned: (v: boolean) => void;
  toggleSidebar: () => void;
  toggleSection: (key: string) => void;
};
const PrefsContext = createContext<Ctx | null>(null);

function applyTheme(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("dlm-prefs") || "{}");
      const theme = (localStorage.getItem("dlm-theme") as Theme) || "system";
      setPrefs({ ...DEFAULTS, ...stored, theme });
    } catch {}
  }, []);

  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((p) => {
      const next = { ...p, ...patch };
      try {
        const { theme, ...rest } = next;
        localStorage.setItem("dlm-prefs", JSON.stringify(rest));
        localStorage.setItem("dlm-theme", theme);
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
    setShowPlanned: (showPlanned) => update({ showPlanned }),
    toggleSidebar: () => update({ sidebarCollapsed: !prefs.sidebarCollapsed }),
    toggleSection: (key) => update({
      collapsedSections: prefs.collapsedSections.includes(key) ? prefs.collapsedSections.filter((k) => k !== key) : [...prefs.collapsedSections, key],
    }),
  }), [prefs, update]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePreferences() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error("usePreferences moet binnen <PreferencesProvider> worden gebruikt");
  return ctx;
}
