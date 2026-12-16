import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useCellSize } from "../quest/Board";
import { endsOf, freeColor, type End, type Item, type Live, type Part, type Setup, type Wire } from "./circuit";

// The table with the circuit: parts with round ends, wires the child draws, sparks running where the current goes.
// Fixed colours: the table looks the same in the light and the dark theme.

const U = 100; // one cell of the board
const W = 10;
const H = 6;
type P = { x: number; y: number; dx: number; dy: number };

/** Where an end is and which way a wire leaves it. */
function endAt(parts: Part[], end: End): P {
  const [id, e] = end.split(".");
  const p = parts.find((x) => x.id === id)!;
  if (p.kind === "cpu") return { x: (p.x + { 1: -1.65, 2: -0.55, K: 0.55, "-": 1.65 }[e]!) * U, y: (p.y - 0.75) * U, dx: 0, dy: -1 };
  const side = (e === "a" ? -1 : 1) * (p.flip ? -1 : 1);
  return p.vertical ? { x: p.x * U, y: (p.y + side * 0.95) * U, dx: 0, dy: side } : { x: (p.x + side * 0.95) * U, y: p.y * U, dx: side, dy: 0 };
}

function curve(a: P, b: P) {
  const bend = 35 + Math.hypot(a.x - b.x, a.y - b.y) * 0.3;
  // the ends look away from each other on one line (both ends of one part): the wire goes around, not across
  const around = a.dx * b.dx + a.dy * b.dy < 0 && Math.abs((a.x - b.x) * a.dy - (a.y - b.y) * a.dx) < 1 && (b.x - a.x) * a.dx + (b.y - a.y) * a.dy < 0;
  if (around) {
    const side = { x: Math.abs(a.dy) * 110, y: -Math.abs(a.dx) * 110 };
    a = { ...a, dx: a.dx * 0.6, dy: a.dy * 0.6 };
    b = { ...b, dx: b.dx * 0.6, dy: b.dy * 0.6 };
    const c = { x1: a.x + a.dx * bend + side.x, y1: a.y + a.dy * bend + side.y, x2: b.x + b.dx * bend + side.x, y2: b.y + b.dy * bend + side.y };
    return { d: `M${a.x} ${a.y} C${c.x1} ${c.y1} ${c.x2} ${c.y2} ${b.x} ${b.y}`, mid: { x: (a.x + 3 * c.x1 + 3 * c.x2 + b.x) / 8, y: (a.y + 3 * c.y1 + 3 * c.y2 + b.y) / 8 } };
  }
  const c = { x1: a.x + a.dx * bend, y1: a.y + a.dy * bend, x2: b.x + b.dx * bend, y2: b.y + b.dy * bend };
  return {
    d: `M${a.x} ${a.y} C${c.x1} ${c.y1} ${c.x2} ${c.y2} ${b.x} ${b.y}`,
    mid: { x: (a.x + 3 * c.x1 + 3 * c.x2 + b.x) / 8, y: (a.y + 3 * c.y1 + 3 * c.y2 + b.y) / 8 },
  };
}

/** A wire that hangs on one end only; its other end lies on the table. */
type Point = { x: number; y: number };
type Loose = { id: number; end: End; color: number; /** Where the free end lies and where it fell from. */ tip: Point; start: Point; /** It crawls back into the end it was pulled from. */ back?: boolean; held?: boolean };

const BOUNCE = (t: number) => (t < 0.55 ? (t / 0.55) ** 2 : 1 - (t < 0.82 ? 0.16 * (1 - ((t - 0.685) / 0.135) ** 2) : 0.04 * (1 - ((t - 0.91) / 0.09) ** 2)));
const FALL_MS = 750;
const LIE_MS = 800; // lies on the table: there is time to catch it
/** The longer the wire, the longer it crawls. */
const crawlMs = (a: Point, b: Point) => Math.min(1900, Math.max(350, Math.hypot(a.x - b.x, a.y - b.y) * 4.8));

/** The bend of a hanging wire: the two middle points of its curve. */
function hang(from: P, p: Point) {
  const slack = Math.min(90, 30 + Math.hypot(p.x - from.x, p.y - from.y) * 0.25);
  return [
    { x: from.x + from.dx * slack, y: from.y + from.dy * slack + slack * 0.5 },
    { x: p.x + (from.x - p.x) * 0.25, y: p.y + slack * 0.7 },
  ];
}

/** Where the free end falls: near its old place, lower, inside the table and not on another end. */
function landing(parts: Part[], from: P): Point {
  const ends = parts.flatMap(endsOf).map((e) => endAt(parts, e));
  const tries = [[130, 215], [165, 170], [90, 250], [190, 120], [-120, 200], [70, 120], [130, 90], [-110, 90], [90, -80], [-90, -80]];
  const spots = tries.map(([dx, dy]) => ({ x: Math.min(W * U - 45, Math.max(45, from.x + dx * (from.dx || 1))), y: Math.min(H * U - 40, Math.max(40, from.y + dy)) }));
  const free = (p: Point) => Math.min(...ends.map((e) => Math.hypot(e.x - p.x, e.y - p.y)));
  return spots.find((p) => free(p) > 75) ?? spots.sort((p, q) => free(q) - free(p))[0];
}

function LooseWire({ wire, from, color, locked, onGone, onGrab, onBack }: { wire: Loose; from: P; color: string; locked: boolean; onGone: () => void; onGrab?: (ev: PointerEvent) => void; onBack: () => void }) {
  const [moving, setMoving] = useState<Point | null>(wire.start);
  const gone = useRef(onGone);
  gone.current = onGone;
  const goBack = useRef(onBack);
  goBack.current = onBack;
  const { tip, start, back, held } = wire;
  useEffect(() => {
    if (held) return setMoving(null);
    const a = back ? tip : start;
    const b = back ? from : tip;
    const ms = back ? crawlMs(a, b) : FALL_MS;
    const [c1, c2] = hang(from, tip);
    let frame = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      const ease = t * t * (3 - 2 * t);
      if (back) {
        // along its own bend, wriggling like a worm
        const k = 1 - ease;
        const u = 1 - k;
        const along = (f: number, p1: number, p2: number, z: number) => u ** 3 * f + 3 * u * u * k * p1 + 3 * u * k * k * p2 + k ** 3 * z;
        const wriggle = Math.sin(t * ms * 0.022) * 13 * Math.min(1, k * 3) * Math.min(1, t * 6);
        setMoving({ x: along(from.x, c1.x, c2.x, tip.x) + wriggle * 0.5, y: along(from.y, c1.y, c2.y, tip.y) + wriggle });
      } else setMoving({ x: a.x + (b.x - a.x) * ease, y: a.y + (b.y - a.y) * BOUNCE(t) });
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    const end = setTimeout(() => (back ? gone.current() : setMoving(null)), ms + 40);
    // nobody has caught it: it crawls home
    const home = back ? undefined : setTimeout(() => goBack.current(), ms + LIE_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
      clearTimeout(home);
    };
    // the place changes while the end is being dragged: that is not a new fall
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wire.id, back, held]);
  const p = moving ?? tip;
  const [m1, m2] = hang(from, p);
  const d = `M${from.x} ${from.y} C${m1.x} ${m1.y} ${m2.x} ${m2.y} ${p.x} ${p.y}`;
  return (
    <g>
      <g pointerEvents="none">
        <path d={d} fill="none" stroke="#020617" strokeWidth="17" strokeLinecap="round" />
        <path d={d} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
      </g>
      <g className={locked ? undefined : "cursor-plug"} style={{ touchAction: "none" }} onPointerDown={locked ? undefined : onGrab}>
        <circle cx={p.x} cy={p.y} r="42" fill="transparent" />
        {!locked && !held && <circle cx={p.x} cy={p.y} r="24" fill="none" stroke="#fde047" strokeWidth="4" className="spark-smoke" />}
        <circle cx={p.x} cy={p.y} r="14" fill="#fde68a" stroke="#0b1026" strokeWidth="4" />
      </g>
    </g>
  );
}

/** A wire that stretches by itself from one end to the other, with a plug on its tip (the shows in the theory). */
function DrawingWire({ d, color, ms, onDone }: { d: string; color: string; ms: number; onDone: () => void }) {
  const path = useRef<SVGPathElement>(null);
  const [t, setT] = useState(0);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - start) / ms));
      setT(k * k * (3 - 2 * k));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // a timer, not the last frame: in a tab that is not seen no frames are drawn
    const end = setTimeout(() => done.current(), ms + 60);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(end);
    };
  }, [d, ms]);
  const el = path.current;
  const tip = el?.getPointAtLength(el.getTotalLength() * t);
  return (
    <g>
      <path ref={path} d={d} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" pathLength={1} strokeDasharray={`${t} 2`} opacity={t ? 1 : 0} />
      {tip && (
        <g transform={`translate(${tip.x} ${tip.y})`}>
          <circle r="27" fill="#fde047" opacity="0.35" />
          <circle r="15" fill="#fde047" stroke="#0b1026" strokeWidth="4" />
        </g>
      )}
    </g>
  );
}

const COLORS = ["#f87171", "#60a5fa", "#4ade80", "#fbbf24", "#c084fc", "#f472b6", "#2dd4bf"];
const fmt = (v: number) => String(Math.round(v * 10) / 10).replace(".", ",");

function PartPicture({ p, setup, live, items }: { p: Part; setup: Setup; live: Live; items: Item[] }) {
  const s = live.parts[p.id];
  const burnt = s?.state === "burnt";
  const glow = s?.state === "ok" || s?.state === "back" ? 1 : s?.state === "weak" ? 0.35 : 0;
  switch (p.kind) {
    case "battery": {
      const n = setup.cells[p.id] ?? 1;
      const w = 130 / n;
      return (
        <g transform={p.flip ? "scale(-1 1)" : undefined}>
          {Array.from({ length: n }, (_, i) => (
            <g key={i} transform={`translate(${-65 + i * w} 0)`}>
              <rect x="1" y="-30" width={w - 8} height="60" rx="9" fill="#334155" />
              <rect x={1 + (w - 8) * 0.6} y="-30" width={(w - 8) * 0.4} height="60" rx="9" fill="#f59e0b" />
              <rect x={w - 8} y="-12" width="7" height="24" rx="3" fill="#cbd5e1" />
            </g>
          ))}
          <text x="0" y="9" textAnchor="middle" fontSize="30" fontWeight="900" fill="#fff" stroke="#0b1026" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke" transform={p.flip ? "scale(-1 1)" : undefined}>
            {n * 3} В
          </text>
        </g>
      );
    }
    case "lamp":
      return (
        <g>
          {glow > 0 && <circle r="72" fill={p.color ?? "#fde047"} opacity={0.35 * glow} />}
          <circle r="44" fill={burnt ? "#1f2937" : glow ? (p.color ?? "#fde047") : "#334155"} fillOpacity={glow === 0.35 ? 0.55 : 1} stroke="#e2e8f0" strokeWidth="5" />
          <path d="M-18 14 L-9 -12 L0 12 L9 -12 L18 14" fill="none" stroke={burnt ? "#64748b" : glow ? "#b45309" : "#94a3b8"} strokeWidth="5" strokeLinejoin="round" strokeDasharray={burnt ? "14 12" : undefined} />
        </g>
      );
    case "led":
      return (
        <g>
          {glow > 0 && <circle r="66" fill={p.color} opacity={0.4 * glow} />}
          <path d="M-34 32 V-6 A34 34 0 0 1 34 -6 V32 Z" fill={burnt ? "#1f2937" : (p.color ?? "#22c55e")} fillOpacity={glow ? 1 : 0.35} stroke="#e2e8f0" strokeWidth="5" strokeLinejoin="round" />
          {/* the arrow shows the only way for the current */}
          <path d={p.flip ? "M16 10 H-14 M-4 0 L-16 10 L-4 20" : "M-16 10 H14 M4 0 L16 10 L4 20"} fill="none" stroke="#0f172a" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    case "buzzer":
      return (
        <g>
          <circle r="42" fill={burnt ? "#1f2937" : "#475569"} stroke="#e2e8f0" strokeWidth="5" />
          <circle r="12" fill="#0f172a" />
          {glow > 0 && (
            <g className="spark-beep" fill="none" stroke="#fde047" strokeWidth="6" strokeLinecap="round" opacity={glow === 1 ? 1 : 0.5}>
              <path d="M-26 -50 A58 58 0 0 1 26 -50" />
              <path d="M-36 -66 A76 76 0 0 1 36 -66" />
            </g>
          )}
        </g>
      );
    case "motor":
      return (
        <g>
          <circle r="46" fill={burnt ? "#1f2937" : "#1e3a5f"} stroke="#e2e8f0" strokeWidth="5" />
          <g className={glow ? (s.state === "back" ? "spark-spin-back" : "spark-spin") : undefined} style={{ animationDuration: glow === 1 ? "0.8s" : "4s" }}>
            {[0, 60, 120].map((a) => (
              <rect key={a} x="-32" y="-6" width="64" height="12" rx="6" fill={burnt ? "#475569" : "#7dd3fc"} transform={`rotate(${a})`} />
            ))}
            <circle r="12" fill="#f59e0b" />
            <circle cx="24" r="6" fill="#f43f5e" />
          </g>
        </g>
      );
    case "resistor":
      return (
        <g>
          <rect x="-58" y="-26" width="116" height="52" rx="16" fill="#e7c9a0" stroke="#a16207" strokeWidth="4" />
          {["#b91c1c", "#7c3aed", "#15803d"].map((c, i) => (
            <rect key={c} x={-38 + i * 14} y="-26" width="8" height="52" fill={c} />
          ))}
          <text x="28" y="11" textAnchor="middle" fontSize="32" fontWeight="900" fill="#451a03" transform={p.vertical ? "rotate(-90 28 0)" : undefined}>
            {setup.ohms[p.id]}
          </text>
        </g>
      );
    case "switch": {
      const on = setup.closed[p.id];
      return (
        <g>
          <rect x="-62" y="-36" width="124" height="72" rx="16" fill="#1e293b" stroke={on ? "#4ade80" : "#64748b"} strokeWidth="5" />
          <circle cx="-36" r="9" fill="#e2e8f0" />
          <circle cx="36" r="9" fill="#e2e8f0" />
          <path d={on ? "M-36 0 H36" : "M-36 0 L26 -28"} stroke={on ? "#4ade80" : "#f87171"} strokeWidth="10" strokeLinecap="round" />
        </g>
      );
    }
    case "button": {
      const on = setup.closed[p.id];
      return (
        <g>
          <rect x="-56" y="-42" width="112" height="84" rx="18" fill="#1e293b" stroke="#64748b" strokeWidth="5" />
          <circle r={on ? 24 : 30} fill={on ? "#16a34a" : "#dc2626"} stroke="#fff" strokeWidth="4" />
        </g>
      );
    }
    case "slot": {
      const item = items.find((i) => i.id === setup.items[p.id]);
      return (
        <g>
          <rect x="-56" y="-42" width="112" height="84" rx="16" fill="#0f172a" stroke="#facc15" strokeWidth="5" strokeDasharray={item ? undefined : "14 10"} />
          <text y="20" textAnchor="middle" fontSize="56" fontWeight="900" fill="#facc15" transform={p.vertical ? "rotate(-90)" : undefined}>
            {item?.emoji ?? "?"}
          </text>
        </g>
      );
    }
    case "cpu":
      return (
        <g>
          <rect x="-225" y="-40" width="450" height="120" rx="20" fill="#065f46" stroke="#34d399" strokeWidth="5" />
          <rect x="-62" y="0" width="124" height="62" rx="10" fill="#0f172a" />
          <text y="41" textAnchor="middle" fontSize="27" fontWeight="900" fill="#a7f3d0">
            МОЗГ
          </text>
        </g>
      );
  }
}

const SIGNS: Partial<Record<Part["kind"], [string, string]>> = { battery: ["−", "+"], led: ["+", "−"], motor: ["+", "−"] };

export function CircuitBoard({
  parts,
  items,
  setup,
  live,
  locked,
  onConnect,
  onCut,
  onPress,
  show,
}: {
  parts: Part[];
  items: Item[];
  setup: Setup;
  live: Live;
  locked: boolean;
  onConnect?: (a: End, b: End, color: number) => void;
  onCut?: (w: Wire) => void;
  /** A switch is turned, a button is pressed or let go. */
  onPress?: (id: string, on: boolean) => void;
  /** The board works by itself: a wire is being stretched, a hand presses a part. */
  show?: { wire?: [End, End]; ms: number; onDone: () => void; hand?: string; /** A wire that has just come off. */ cut?: Wire };
}) {
  const { box, cell } = useCellSize(W, H);
  const svg = useRef<SVGSVGElement>(null);
  const [from, setFrom] = useState<End | null>(null); // the wire starts here
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null); // the free end follows the finger
  const ends = parts.flatMap(endsOf).map((e) => ({ e, at: endAt(parts, e) }));
  const [loose, setLoose] = useState<Loose[]>([]);
  const ids = useRef(0);
  const [grabbed, setGrabbed] = useState<number | null>(null);
  const patch = (id: number, next: Partial<Loose>) => setLoose((l) => l.map((x) => (x.id === id ? { ...x, ...next } : x)));
  const paint = (w: Wire, i: number) => COLORS[(w.color ?? i) % COLORS.length];

  /** The far end comes off and falls on the table; the wire holds on to the end it was pulled from. */
  function detach(w: Wire) {
    const at = endAt(parts, w.b);
    setLoose((l) => [...l, { id: ++ids.current, end: w.a, color: w.color ?? 0, start: { x: at.x, y: at.y }, tip: landing(parts, at) }]);
  }
  function snip(w: Wire) {
    detach(w);
    onCut?.(w);
  }
  // in the shows it comes off by itself
  const shown = show?.cut;
  useEffect(() => {
    if (!shown) return;
    detach(shown);
    return () => setLoose([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  function point(ev: PointerEvent) {
    const m = svg.current!.getScreenCTM()!.inverse();
    return { x: ev.clientX * m.a + m.e, y: ev.clientY * m.d + m.f };
  }
  const nearest = (x: number, y: number) => ends.map((q) => ({ e: q.e, d: Math.hypot(q.at.x - x, q.at.y - y) })).sort((p, q) => p.d - q.d)[0];
  const inside = (q: Point) => ({ x: Math.min(W * U - 25, Math.max(25, q.x)), y: Math.min(H * U - 25, Math.max(25, q.y)) });
  function choose(e: End) {
    if (locked) return;
    if (from && from !== e) {
      onConnect?.(from, e, freeColor(setup.wires));
      setFrom(null);
    } else setFrom(from === e ? null : e);
  }
  function down(ev: PointerEvent, e: End) {
    if (locked) return;
    ev.preventDefault();
    svg.current!.setPointerCapture(ev.pointerId);
    if (from && from !== e) return choose(e); // the second of two taps
    setFrom(e);
    setPos(point(ev));
  }
  function up(ev: PointerEvent) {
    if (grabbed !== null) {
      const w = loose.find((x) => x.id === grabbed);
      setGrabbed(null);
      if (!w) return;
      const q = point(ev);
      const hit = nearest(q.x, q.y);
      if (hit.d >= 60) patch(w.id, { held: false, tip: inside(q), start: inside(q) }); // put on the table: lies a little and crawls home
      else if (hit.e === w.end) patch(w.id, { held: false, back: true }); // brought back to its own end: not needed any more
      else {
        onConnect?.(w.end, hit.e, w.color);
        setLoose((l) => l.filter((x) => x !== w));
      }
      return;
    }
    if (!pos || !from) return;
    const q = point(ev);
    setPos(null);
    const hit = nearest(q.x, q.y);
    if (hit.d < 60 && hit.e !== from) {
      onConnect?.(from, hit.e, freeColor(setup.wires));
      setFrom(null);
    } else if (hit.e !== from || hit.d >= 60) {
      // dropped on the table: the wire goes back where it came from
      setLoose((l) => [...l, { id: ++ids.current, end: from, color: freeColor(setup.wires), start: q, tip: q, back: true }]);
      setFrom(null);
    } // let go on the same end — it waits for the second tap
  }

  return (
    <div ref={box} className="w-full">
      <div className="mx-auto overflow-hidden rounded-3xl border-4 border-[#312e81] bg-[#0b1026]" style={{ width: cell * W + 8, maxWidth: "100%" }}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W * U} ${H * U}`}
          className={`block h-auto w-full select-none ${locked ? "" : "cursor-wrench"}`}
          onPointerMove={(ev) => {
            if (grabbed !== null) patch(grabbed, { tip: inside(point(ev)) });
            else if (pos) setPos(point(ev));
          }}
          onPointerUp={up}
          onPointerCancel={() => {
            setPos(null);
            setFrom(null);
            if (grabbed !== null) patch(grabbed, { held: false });
            setGrabbed(null);
          }}
        >
          <defs>
            <pattern id="spark-grid" width="50" height="50" patternUnits="userSpaceOnUse">
              <circle cx="25" cy="25" r="2.5" fill="#1e293b" />
            </pattern>
          </defs>
          <rect width={W * U} height={H * U} fill="url(#spark-grid)" />

          {parts.map((p) => {
            const press = !locked && (p.kind === "switch" || p.kind === "button");
            return (
              <g key={p.id} transform={`translate(${p.x * U} ${p.y * U})`}>
                <g
                  transform={p.vertical ? "rotate(90)" : undefined}
                  className={press ? "cursor-pointer outline-none focus-visible:[filter:drop-shadow(0_0_8px_#fde047)]" : undefined}
                  {...(press && {
                    role: "button",
                    tabIndex: 0,
                    "aria-label": p.name,
                    "aria-pressed": !!setup.closed[p.id],
                    onPointerDown: (ev: PointerEvent<SVGGElement>) => {
                      ev.currentTarget.setPointerCapture(ev.pointerId);
                      onPress?.(p.id, p.kind === "button" ? true : !setup.closed[p.id]);
                    },
                    onPointerUp: () => p.kind === "button" && onPress?.(p.id, false),
                    onPointerCancel: () => p.kind === "button" && onPress?.(p.id, false),
                    onKeyDown: (ev: React.KeyboardEvent) => {
                      if (ev.repeat || (ev.key !== " " && ev.key !== "Enter")) return;
                      ev.preventDefault();
                      onPress?.(p.id, p.kind === "button" ? true : !setup.closed[p.id]);
                    },
                    onKeyUp: () => p.kind === "button" && onPress?.(p.id, false),
                  })}
                >
                  {p.kind !== "cpu" && <path d="M-95 0 H95" stroke="#94a3b8" strokeWidth="7" />}
                  <PartPicture p={p} setup={setup} live={live} items={items} />
                </g>
                {p.need && (
                  <text
                    x={p.vertical ? 62 : 0}
                    y={p.vertical ? 8 : 92}
                    textAnchor={p.vertical ? "start" : "middle"}
                    fontSize="24"
                    fontWeight="800"
                    fill={live.parts[p.id].state === "burnt" ? "#fb7185" : live.parts[p.id].state === "ok" ? "#4ade80" : "#cbd5e1"}
                  >
                    {fmt(live.short ? 0 : live.parts[p.id].volts)} из {p.need} В
                  </text>
                )}
                {live.parts[p.id]?.state === "burnt" && (
                  <text y="-34" textAnchor="middle" fontSize="58" className="spark-smoke">
                    💨
                  </text>
                )}
                {p.kind === "battery" && live.short && (
                  <text y="-40" textAnchor="middle" fontSize="54" className="spark-smoke">
                    🔥
                  </text>
                )}
              </g>
            );
          })}

          {setup.wires.map((w, i) => {
            const { d, mid } = curve(endAt(parts, w.a), endAt(parts, w.b));
            const f = live.flow[i] ?? 0;
            const runs = Math.abs(f) > 0.03;
            const color = w.fixed ? "#94a3b8" : paint(w, i);
            const cut = !w.fixed && !locked;
            return (
              <g
                key={`${w.a}~${w.b}`}
                className={cut ? "group cursor-scissors outline-none" : undefined}
                {...(cut && {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": "Убрать провод",
                  onClick: () => snip(w),
                  onKeyDown: (ev: React.KeyboardEvent) => (ev.key === "Enter" || ev.key === "Delete") && snip(w),
                })}
              >
                <path d={d} fill="none" stroke="transparent" strokeWidth="34" />
                <path d={d} fill="none" stroke="#020617" strokeWidth="17" strokeLinecap="round" />
                <path d={d} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" className={cut ? "group-hover:opacity-60 group-focus-visible:opacity-60" : undefined} />
                {runs && <path d={d} fill="none" stroke="#fef9c3" strokeWidth="6" strokeLinecap="round" strokeDasharray="2 26" className={f > 0 ? "spark-run" : "spark-run-back"} style={{ animationDuration: `${Math.max(0.25, Math.min(1.4, 0.3 / Math.abs(f)))}s` }} />}
                {w.broken && (
                  <g transform={`translate(${mid.x} ${mid.y})`}>
                    <circle r="17" fill="#0b1026" />
                    <path d="M-17 4 l8 -8 M-16 -5 l6 9 M17 -4 l-8 8 M16 6 l-6 -9" stroke="#fdba74" strokeWidth="4" strokeLinecap="round" />
                  </g>
                )}
              </g>
            );
          })}

          {loose.map((w) => (
            <LooseWire
              key={w.id}
              wire={w}
              from={endAt(parts, w.end)}
              color={COLORS[w.color % COLORS.length]}
              locked={locked}
              onGone={() => setLoose((l) => l.filter((x) => x.id !== w.id))}
              onBack={() => patch(w.id, { back: true })}
              onGrab={(ev) => {
                ev.preventDefault();
                svg.current!.setPointerCapture(ev.pointerId);
                setGrabbed(w.id);
                patch(w.id, { held: true, back: false, tip: inside(point(ev)) });
              }}
            />
          ))}

          {show?.wire && (
            <DrawingWire key={show.wire.join("~")} d={curve(endAt(parts, show.wire[0]), endAt(parts, show.wire[1])).d} color={COLORS[freeColor(setup.wires) % COLORS.length]} ms={show.ms} onDone={show.onDone} />
          )}

          {from && pos && <path d={`M${endAt(parts, from).x} ${endAt(parts, from).y} L${pos.x} ${pos.y}`} stroke="#fde047" strokeWidth="9" strokeLinecap="round" strokeDasharray="4 16" />}

          {ends.map(({ e, at }) => {
            const [pid, side] = e.split(".");
            const p = parts.find((x) => x.id === pid)!;
            const sign = p.kind === "cpu" ? side.replace("-", "−") : SIGNS[p.kind]?.[side === "a" ? 0 : 1];
            const color = sign === "+" ? "#ef4444" : sign === "−" ? "#3b82f6" : "#e2e8f0";
            return (
              <g
                key={e}
                role="button"
                tabIndex={locked ? -1 : 0}
                aria-label={`${p.name}, конец ${sign === "+" ? "плюс" : sign === "−" ? "минус" : (sign ?? (side === "a" ? "первый" : "второй"))}`}
                data-end={e}
                className={`outline-none ${locked ? "" : "cursor-plug"} focus-visible:[filter:drop-shadow(0_0_8px_#fde047)]`}
                style={{ touchAction: "none" }}
                onPointerDown={(ev) => down(ev, e)}
                onKeyDown={(ev) => {
                  if (ev.key !== "Enter" && ev.key !== " ") return;
                  ev.preventDefault();
                  choose(e);
                }}
              >
                <circle cx={at.x} cy={at.y} r="44" fill="transparent" />
                {from === e && <circle cx={at.x} cy={at.y} r="30" fill="none" stroke="#fde047" strokeWidth="6" />}
                <circle cx={at.x} cy={at.y} r="19" fill={color} stroke="#0b1026" strokeWidth="5" />
                {sign && (
                  <text x={at.x} y={at.y + 9} textAnchor="middle" fontSize="27" fontWeight="900" fill={color === "#e2e8f0" ? "#0f172a" : "#fff"}>
                    {sign}
                  </text>
                )}
              </g>
            );
          })}
          {/* the hand that presses a switch or a button */}
          {parts
            .filter((p) => p.id === show?.hand)
            .map((p) => (
              <text key={p.id} x={p.x * U} y={p.y * U + 78} textAnchor="middle" fontSize="76" className="spark-hand">
                👆
              </text>
            ))}
        </svg>
      </div>
    </div>
  );
}
