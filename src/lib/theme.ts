import { getConsent } from "./storage";

// Light or dark is a setting of this device, not a part of the progress: the account never changes it.
// The tab remembers the choice even before the visitor has agreed to saving (the course page and the trainers
// share it: they live on one address), the browser keeps it only with the consent.
// index.html and the course page read it in the same order: the tab, then the browser, then dark.

const KEY = "theme";

export type Theme = "light" | "dark";

const write = (to: () => Storage, theme: Theme) => {
  try {
    to().setItem(KEY, theme);
  } catch {
    // blocked storage — the theme lives until the page is closed
  }
};

/** What is on the screen now: index.html has set it before anything was drawn. */
export const currentTheme = (): Theme => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export function chooseTheme(theme: Theme) {
  document.documentElement.classList.toggle("dark", theme === "dark");
  write(() => sessionStorage, theme);
  if (getConsent() === "granted") write(() => localStorage, theme);
}
