"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

type Props = {
  inverted?: boolean;
};

type Theme = "light" | "dark";
const themeStorageKey = "jersey-ops-theme";

function getThemeSnapshot(): Theme {
  const savedTheme = window.localStorage.getItem(themeStorageKey);
  if (savedTheme === "light" || savedTheme === "dark") return savedTheme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function subscribeToTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("jersey-ops-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("jersey-ops-theme-change", onChange);
  };
}

export function ThemeToggle({ inverted = false }: Props) {
  const theme = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, () => "light");

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggleTheme() {
    const nextTheme = theme === "dark" ? "light" : "dark";
    window.localStorage.setItem(themeStorageKey, nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    window.dispatchEvent(new Event("jersey-ops-theme-change"));
  }

  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const buttonStyle = inverted
    ? "border-white/20 bg-transparent text-white hover:bg-white/10"
    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold transition ${buttonStyle}`}
    >
      {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
      <span className="hidden sm:inline">{theme === "dark" ? "Light" : "Dark"}</span>
    </button>
  );
}
