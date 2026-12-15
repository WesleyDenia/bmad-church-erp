"use client";

import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { applyTheme, resolveTheme, THEME_CHANGE_EVENT, THEME_STORAGE_KEY } from "@/features/theme/theme";

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_STORAGE_KEY || event.key === null) {
      document.documentElement.dataset.theme = resolveTheme(event.key === null ? null : event.newValue);
      callback();
    }
  };
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getTheme() {
  return resolveTheme(document.documentElement.dataset.theme ?? null);
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light");
  const isDark = theme === "dark";
  const label = isDark ? "Ativar tema claro" : "Ativar tema escuro";
  return <Button type="button" variant="ghost" size="sm" className="size-10 px-0" aria-label={label} title={label} onClick={() => applyTheme(isDark ? "light" : "dark")}>
    {isDark ? <Sun aria-hidden="true" className="size-5" /> : <Moon aria-hidden="true" className="size-5" />}
  </Button>;
}
