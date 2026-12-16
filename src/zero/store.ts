import { loadJSON, saveJSON } from "../lib/storage";

// «0 ступень» is open to everybody, even without an account. Results are plain numbers, the bigger the better,
// so two copies of the progress join by taking the maximum (see lib/merge.ts). No points and no ranks here.

/** Best results of the typing trainer: "ru-1" — speed, "ru-1*" — stars. */
export const TYPING_KEY = "wdt:typing";
/** How far the history of the internet and the story of Pixel are read. */
export const ZERO_KEY = "wdt:zero";

export const readNumbers = (key: string) => loadJSON<Record<string, number>>(key) ?? {};

/** Saves the values that beat the old ones; returns everything that is saved now. */
export function keepBest(key: string, add: Record<string, number>) {
  const before = readNumbers(key);
  const next = { ...before };
  for (const [k, v] of Object.entries(add)) next[k] = Math.max(v, Number(before[k]) || 0);
  saveJSON(key, next);
  return next;
}
