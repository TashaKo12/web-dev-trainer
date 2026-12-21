import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Makes its content smaller, just enough to fit the given height (px), so that no scroll bar is needed.
 *  Below `min` the text would be too small to read: the content then keeps that size and whoever is around may scroll.
 *  `grow` — nothing inside may be cut or scrolled (a program): then the box gets taller than the room, and the page with it. */
export function FitBox({ room, min = 0.45, grow = false, className, children }: { room: number | undefined; min?: number; grow?: boolean; className?: string; children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const fit = () => {
    const o = outer.current;
    const i = inner.current;
    if (!o || !i) return;
    i.style.maxHeight = "";
    let z = 1;
    i.style.setProperty("zoom", "1");
    while (room !== undefined && o.offsetHeight > room && z > min) {
      z = Math.max(min, z - 0.04);
      i.style.setProperty("zoom", String(z));
    }
    if (!grow && room !== undefined && o.offsetHeight > room) i.style.maxHeight = `${room / z}px`;
  };
  // the content may change with every render: the size is found before the screen is painted
  useLayoutEffect(fit);
  const latest = useRef(fit);
  latest.current = fit;
  useEffect(() => {
    const again = () => latest.current();
    window.addEventListener("resize", again);
    void document.fonts?.ready.then(again);
    return () => window.removeEventListener("resize", again);
  }, []);
  return (
    <div ref={outer}>
      <div ref={inner} className={className}>
        {children}
      </div>
    </div>
  );
}

/** A window over the page (a finished level): always seen whole. `wide` — room for two columns. */
export function FitDialog({ wide = false, children }: { wide?: boolean; children: ReactNode }) {
  const room = useWindowHeight() - 24;
  // out of the page's <main>: its header would cover the top of the window. Still a "main" tag, because
  // the dark theme's colours are written for what is inside "main".
  return createPortal(
    <main role="dialog" aria-modal="true" className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 px-4 backdrop-blur-sm">
      <div className={`animate-fade-in w-full ${wide ? "max-w-3xl" : "max-w-lg"}`}>
        <FitBox room={room} min={0.5} className="overflow-y-auto rounded-3xl bg-white p-6 text-center text-slate-800 shadow-2xl dark:!bg-slate-800">
          {children}
        </FitBox>
      </div>
    </main>,
    document.body,
  );
}

function useWindowHeight() {
  const [h, setH] = useState(window.innerHeight);
  useEffect(() => {
    const on = () => setH(window.innerHeight);
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return h;
}
