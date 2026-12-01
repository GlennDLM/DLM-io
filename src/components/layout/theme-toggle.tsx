"use client";

import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

type Theme = "light" | "dark" | "system";
const order: Theme[] = ["system", "light", "dark"];
const labels: Record<Theme, string> = { system: "Systeemthema", light: "Licht thema", dark: "Donker thema" };

function apply(t: Theme) {
  const dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("system");

  useEffect(() => {
    try { setTheme((localStorage.getItem("dlm-theme") as Theme) || "system"); } catch {}
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const on = () => apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [theme]);

  const next = () => {
    const t = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(t);
    try { localStorage.setItem("dlm-theme", t); } catch {}
    apply(t);
  };

  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
  return (
    <button onClick={next} className="flex size-9 items-center justify-center rounded-md text-muted hover:bg-surface-2 hover:text-text"
      aria-label={`${labels[theme]} – klik om te wisselen`} title={labels[theme]}>
      <Icon className="size-4" />
    </button>
  );
}
