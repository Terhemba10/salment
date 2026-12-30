"use client";
import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Theme, THEME_KEY } from "@/lib/theme";

const listeners = new Set<() => void>();
const current = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function apply(theme: Theme) {
  if (theme === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  listeners.forEach((l) => l());
}

function choose(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // storage blocked: the choice lasts until the page is closed
  }
  apply(theme);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Follow a change made in another tab.
  const other = (e: StorageEvent) => e.key === THEME_KEY && apply(e.newValue === "dark" ? "dark" : "light");
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", other);
  };
}

/** One round button: a moon to go dark, a sun to go back to light. */
export default function ThemeSwitch() {
  const theme = useSyncExternalStore<Theme>(subscribe, current, () => "light");
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = `Switch to ${next} mode`;
  return (
    <button type="button" className="theme" aria-label={label} title={label} onClick={() => choose(next)}>
      {next === "dark" ? <Moon aria-hidden /> : <Sun aria-hidden />}
    </button>
  );
}
