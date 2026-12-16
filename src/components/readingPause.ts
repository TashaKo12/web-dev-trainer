import { useEffect, useState } from "react";
import { isTeacher } from "../lib/teacher";

// Children click through the theory and the Creator's letters without reading. The first time the button waits,
// counting down; what has been read once on this computer opens without waiting. The teacher never waits.

export const READING_SECONDS = 20;

/** The prefix is cleared when the student signs out (see resetDevice in lib/storage.ts). */
const PREFIX = "read-pause:";
const seen = new Set<string>();

function wasRead(text: string) {
  if (seen.has(text)) return true;
  try {
    return localStorage.getItem(PREFIX + text) !== null;
  } catch {
    return false;
  }
}

function markRead(text: string) {
  if (isTeacher() || wasRead(text)) return;
  seen.add(text);
  try {
    localStorage.setItem(PREFIX + text, "1");
  } catch {
    // storage blocked: remembered until the page is closed
  }
}

export const needsReading = (text: string) => !isTeacher() && !wasRead(text.slice(0, 60));

/** Seconds left before the reader may go on; 0 — at once. `text` is what is read (null — nothing to wait for). */
export function useReadingPause(text: string | null, seconds = READING_SECONDS) {
  const id = text === null ? null : text.slice(0, 60);
  const fresh = () => ({ id, left: id !== null && needsReading(id) ? seconds : 0 });
  const [state, setState] = useState(fresh);
  // the next line of a scene: start again
  const now = state.id === id ? state : fresh();
  if (now !== state) setState(now);
  const waiting = now.left > 0;

  useEffect(() => {
    if (id === null) return;
    if (!waiting) {
      markRead(id);
      return;
    }
    const t = setInterval(() => {
      // another tab is open: nobody is reading
      if (document.visibilityState === "visible") setState((s) => (s.left > 0 ? { ...s, left: s.left - 1 } : s));
    }, 1000);
    return () => clearInterval(t);
  }, [id, waiting]);

  return now.left;
}

export const waitLabel = (left: number) => `📖 Читай внимательно… ${left}`;
