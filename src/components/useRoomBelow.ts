import { useEffect, useRef, useState } from "react";
import { rem } from "../quest/Board";

// A level is played on one screen. On a wide screen a side column may be only as tall as the room from its top
// to the bottom of the window; a long program then scrolls inside its own box, not the whole page.

/** Two columns: a wide window, or a low one lying on its side (the "low:" classes). */
const twoColumns = () => window.innerWidth >= 1024 || window.matchMedia("(min-width: 700px) and (max-height: 1080px) and (orientation: landscape)").matches;

/** Both are in rem. minRoom: what the column needs at least; in a lower window the page scrolls instead.
 *  bottomGap: the page's padding under the column. */
export function useRoomBelow<T extends HTMLElement>(minRoom = 14, bottomGap = 1) {
  const ref = useRef<T>(null);
  const [room, setRoom] = useState<number | undefined>(undefined);
  useEffect(() => {
    const fit = () => {
      const el = ref.current;
      if (!el || !twoColumns()) return setRoom(undefined);
      const top = el.getBoundingClientRect().top + window.scrollY;
      const r = window.innerHeight - top - bottomGap * rem();
      setRoom(Math.max(r, minRoom * rem()));
    };
    fit();
    window.addEventListener("resize", fit);
    const t = setTimeout(fit, 300); // after fonts and pictures settle
    // the text above can change (another level, a new hint): measure again
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      clearTimeout(t);
    };
  }, [minRoom, bottomGap]);
  return { ref, room };
}

/** The same for a column with one growing list: everything else in it keeps its size, and only the list is limited.
 *  The list never gets lower than minList (rem), so what the child has put there is always seen.
 *  The column must not stretch to its grid row (self-start). */
export function useListRoom<C extends HTMLElement, L extends HTMLElement>(minList = 4, bottomGap = 1) {
  const column = useRef<C>(null);
  const list = useRef<L>(null);
  const [room, setRoom] = useState<number | undefined>(undefined);
  useEffect(() => {
    const fit = () => {
      const c = column.current;
      const l = list.current;
      if (!c || !l || !twoColumns()) return setRoom(undefined);
      const top = c.getBoundingClientRect().top + window.scrollY;
      const others = c.offsetHeight - l.offsetHeight;
      setRoom(Math.max(minList * rem(), Math.floor(window.innerHeight - top - others - bottomGap * rem())));
    };
    fit();
    window.addEventListener("resize", fit);
    const t = setTimeout(fit, 300); // after fonts and pictures settle
    // the text above or the buttons below can change: measure again
    const ro = new ResizeObserver(fit);
    ro.observe(document.body);
    if (column.current) ro.observe(column.current);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", fit);
      clearTimeout(t);
    };
  }, [minList, bottomGap]);
  return { column, list, room };
}
