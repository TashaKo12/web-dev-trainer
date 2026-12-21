import { useEffect, useRef, useState } from "react";
import { growFlower } from "../lib/cursors";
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

export function markRead(text: string) {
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

  // the mouse is a flower that grows while the child reads, and stays in bloom for a moment at the end
  const left = now.left;
  const grew = useRef(false);
  useEffect(() => {
    if (left > 0) {
      grew.current = true;
      growFlower(0.99 * (1 - left / seconds));
      return () => growFlower(null);
    }
    if (!grew.current) return;
    grew.current = false;
    growFlower(1);
    const t = setTimeout(() => growFlower(null), 1500);
    return () => {
      clearTimeout(t);
      growFlower(null);
    };
  }, [left, seconds]);

  return left;
}

export const waitLabel = (left: number) => `📖 Читай внимательно… ${left}`;
