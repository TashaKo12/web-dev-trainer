import { useSyncExternalStore } from "react";
import { mergeValue } from "./merge";

// Everything the site remembers goes through here. Until the user agrees,
// data lives only in memory for the current tab; nothing is written to the browser.

export type Consent = "granted" | "denied";

const CONSENT_KEY = "wdt:consent";
const POINTS_KEY = "wdt:points";
// the theme is not here: it belongs to the device, not to the student (see theme.ts)
const LEGACY_KEYS = ["web-dev-trainer:progress", "python-print-missions"];

const isOurKey = (k: string) => (k.startsWith("wdt:") || LEGACY_KEYS.includes(k)) && k !== CONSENT_KEY && k !== "wdt:cloud-code" && k !== "wdt:cloud-owner";

function storageGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // private mode or blocked storage — keep working in memory
  }
}

const memory = new Map<string, string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

let consent: Consent | null = (() => {
  const v = storageGet(CONSENT_KEY);
  return v === "granted" || v === "denied" ? v : null;
})();

export function loadItem(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  return consent === "denied" ? null : storageGet(key);
}

const saveListeners = new Set<(key: string) => void>();

/** Called after a value actually changed — used to sync progress to the cloud. */
export function onSave(listener: (key: string) => void) {
  saveListeners.add(listener);
  return () => {
    saveListeners.delete(listener);
  };
}

export function saveItem(key: string, value: string) {
  const changed = loadItem(key) !== value;
  // another tab may have saved more in the meantime: keep the better of the two
  if (changed && consent === "granted" && isOurKey(key)) {
    const stored = storageGet(key);
    if (stored !== null && stored !== memory.get(key)) value = mergeValue(key, value, stored);
  }
  memory.set(key, value);
  if (consent === "granted") storageSet(key, value);
  if (changed) saveListeners.forEach((l) => l(key));
}

export function removeItem(key: string) {
  memory.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {
    // nothing to remove
  }
}

/** The participant's short cloud code lives on this device only; it is not part of the progress itself. */
export const CLOUD_CODE_KEY = "wdt:cloud-code";
export const CLOUD_OWNER_KEY = "wdt:cloud-owner";

export function loadJSON<T>(key: string): T | null {
  const raw = loadItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveJSON(key: string, value: unknown) {
  saveItem(key, JSON.stringify(value));
}

function clearSaved() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k === "theme" || k.startsWith("wdt:") || LEGACY_KEYS.includes(k))) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch {
    // nothing to clear
  }
}

/** Signs this device out: forgets the participant and all progress saved here (the theme stays). */
export function resetDevice() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("wdt:") || k.startsWith("theory-read:") || k.startsWith("read-pause:") || k.startsWith("slide:") || LEGACY_KEYS.includes(k))) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    localStorage.removeItem("cloud-pending"); // the account waiting for approval goes with it
    localStorage.removeItem("cloud-courses"); // and the courses the teacher opened to it
    localStorage.removeItem("cloud-stage");
  } catch {
    // nothing stored
  }
  memory.clear();
}

/** True when this device already has some progress. */
export function hasLocalProgress() {
  return Object.keys(exportData()).length > 0;
}

export function getConsent() {
  return consent;
}

export function setConsent(value: Consent) {
  if (value === "granted" && consent !== "granted") {
    // keep anything that was already saved on this device, then add this session on top
    for (const k of [...LEGACY_KEYS, POINTS_KEY]) {
      const stored = storageGet(k);
      if (stored !== null && !memory.has(k)) memory.set(k, stored);
    }
    memory.forEach((v, k) => storageSet(k, v));
    try {
      // the theme chosen before the consent lived only in this tab
      const theme = sessionStorage.getItem("theme");
      if (theme) storageSet("theme", theme);
    } catch {
      // blocked storage
    }
  }
  if (value === "denied") clearSaved();
  consent = value;
  storageSet(CONSENT_KEY, value);
  emit();
}

/** Everything this site remembers (saved on the device and kept in memory), for the restore code. */
export function exportData(): Record<string, string> {
  const data: Record<string, string> = {};
  if (consent !== "denied") {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && isOurKey(k)) data[k] = localStorage.getItem(k) ?? "";
      }
    } catch {
      // storage unavailable — memory below is still exported
    }
  }
  memory.forEach((v, k) => {
    if (isOurKey(k)) data[k] = v;
  });
  return data;
}

/** Restores data from a restore code. Requires consent, otherwise it would vanish on reload. */
export function importData(data: Record<string, string>) {
  if (consent !== "granted") setConsent("granted");
  for (const [k, v] of Object.entries(data)) {
    if (isOurKey(k) && typeof v === "string") saveItem(k, v);
  }
}

let points: Record<string, number> = loadJSON<Record<string, number>>(POINTS_KEY) ?? {};
let total = Object.values(points).reduce((a, b) => a + b, 0);

/** Records the best result for one source (a practice, a deck, missions); the total only grows. */
export function reportPoints(source: string, value: number) {
  const gained = value - (points[source] ?? 0);
  if (gained <= 0) return;
  points = { ...points, [source]: value };
  total = Object.values(points).reduce((a, b) => a + b, 0);
  saveJSON(POINTS_KEY, points);
  addSeasonPoints(gained);
  emit();
}

// ── seasons: the rating restarts every season (winter = December to February) ──
const SEASON_POINTS_KEY = "wdt:points-season";

/** "2026-autumn"; December counts toward the next year's winter, e.g. December 2026 → "2027-winter". */
export function seasonKey(d = new Date()) {
  const m = d.getMonth() + 1;
  const y = d.getFullYear();
  if (m === 12) return `${y + 1}-winter`;
  if (m <= 2) return `${y}-winter`;
  if (m <= 5) return `${y}-spring`;
  if (m <= 8) return `${y}-summer`;
  return `${y}-autumn`;
}

function addSeasonPoints(gained: number) {
  const ledger = loadJSON<Record<string, number>>(SEASON_POINTS_KEY) ?? {};
  const key = seasonKey();
  ledger[key] = (ledger[key] ?? 0) + gained;
  saveJSON(SEASON_POINTS_KEY, ledger);
}

// points earned before seasons existed count toward the season in progress
if (total > 0 && loadItem(SEASON_POINTS_KEY) === null) saveJSON(SEASON_POINTS_KEY, { [seasonKey()]: total });

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useConsent() {
  return useSyncExternalStore(subscribe, () => consent);
}

export function useTotalPoints() {
  return useSyncExternalStore(subscribe, () => total);
}

export const POINTS = { practice: 10, mission: 10, card: 5 } as const;

// ── progress changed from outside (the teacher counted tasks): open pages re-read it ──
const replacedListeners = new Set<() => void>();

export function onProgressReplaced(listener: () => void) {
  replacedListeners.add(listener);
  return () => {
    replacedListeners.delete(listener);
  };
}

export function notifyProgressReplaced() {
  points = { ...(loadJSON<Record<string, number>>(POINTS_KEY) ?? {}) };
  total = Object.values(points).reduce((a, b) => a + b, 0);
  emit();
  replacedListeners.forEach((l) => l());
}

/** Takes in values that came from elsewhere (the account, another tab) and tells the open pages. */
export function applyValues(values: Record<string, string>) {
  const keys = Object.keys(values).filter(isOurKey);
  for (const k of keys) {
    memory.set(k, values[k]);
    if (consent === "granted") storageSet(k, values[k]);
  }
  if (keys.length) notifyProgressReplaced();
}

// another tab of the site saved something: this one must not go on with the old value
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (!e.key || e.newValue === null || consent !== "granted" || !isOurKey(e.key)) return;
    const mine = loadItem(e.key);
    const next = mine === null || mine === e.newValue ? e.newValue : mergeValue(e.key, e.newValue, mine);
    memory.set(e.key, next);
    notifyProgressReplaced();
  });
}
