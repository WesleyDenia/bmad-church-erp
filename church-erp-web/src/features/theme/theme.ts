export type Theme = "light" | "dark";
export const THEME_STORAGE_KEY = "church-erp-theme";
export const THEME_CHANGE_EVENT = "church-erp-theme-change";

export function resolveTheme(value: string | null): Theme {
  return value === "dark" ? "dark" : "light";
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The theme still works for this page when browser storage is unavailable.
  }
  window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
}

export const themeInitScript = `(function(){try{var t=localStorage.getItem('church-erp-theme');document.documentElement.dataset.theme=t==='dark'?'dark':'light'}catch(e){document.documentElement.dataset.theme='light'}})();`;
