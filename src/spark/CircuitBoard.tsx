import { useRef, useState, type PointerEvent } from "react";
import { useCellSize } from "../quest/Board";
import { endsOf, type End, type Item, type Live, type Part, type Setup, type Wire } from "./circuit";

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
}: {
  parts: Part[];
  items: Item[];
  setup: Setup;
  live: Live;
  locked: boolean;
  onConnect: (a: End, b: End) => void;
  onCut: (w: Wire) => void;
  /** A switch is turned, a button is pressed or let go. */
  onPress: (id: string, on: boolean) => void;
}) {
  const { box, cell } = useCellSize(W, H);
  const svg = useRef<SVGSVGElement>(null);
  const [from, setFrom] = useState<End | null>(null); // the wire starts here
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null); // the free end follows the finger
  const ends = parts.flatMap(endsOf).map((e) => ({ e, at: endAt(parts, e) }));

  function point(ev: PointerEvent) {
    const m = svg.current!.getScreenCTM()!.inverse();
    return { x: ev.clientX * m.a + m.e, y: ev.clientY * m.d + m.f };
  }
  const nearest = (x: number, y: number) => ends.map((q) => ({ e: q.e, d: Math.hypot(q.at.x - x, q.at.y - y) })).sort((p, q) => p.d - q.d)[0];
  function choose(e: End) {
    if (locked) return;
    if (from && from !== e) {
      onConnect(from, e);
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
    if (!pos || !from) return;
    const q = point(ev);
    setPos(null);
    const hit = nearest(q.x, q.y);
    if (hit.d < 60 && hit.e !== from) {
      onConnect(from, hit.e);
      setFrom(null);
    } else if (hit.e !== from || hit.d >= 60) setFrom(null); // dropped on the table; let go on the same end — it waits for the second tap
  }

  return (
    <div ref={box} className="w-full">
      <div className="mx-auto overflow-hidden rounded-3xl border-4 border-[#312e81] bg-[#0b1026]" style={{ width: cell * W + 8, maxWidth: "100%" }}>
        <svg
          ref={svg}
          viewBox={`0 0 ${W * U} ${H * U}`}
          className={`block h-auto w-full select-none ${locked ? "" : "cursor-wrench"}`}
          onPointerMove={(ev) => pos && setPos(point(ev))}
          onPointerUp={up}
          onPointerCancel={() => {
            setPos(null);
            setFrom(null);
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
                      onPress(p.id, p.kind === "button" ? true : !setup.closed[p.id]);
                    },
                    onPointerUp: () => p.kind === "button" && onPress(p.id, false),
                    onPointerCancel: () => p.kind === "button" && onPress(p.id, false),
                    onKeyDown: (ev: React.KeyboardEvent) => {
                      if (ev.repeat || (ev.key !== " " && ev.key !== "Enter")) return;
                      ev.preventDefault();
                      onPress(p.id, p.kind === "button" ? true : !setup.closed[p.id]);
                    },
                    onKeyUp: () => p.kind === "button" && onPress(p.id, false),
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
            const color = w.fixed ? "#94a3b8" : COLORS[i % COLORS.length];
            const cut = !w.fixed && !locked;
            return (
              <g
                key={`${w.a}~${w.b}`}
                className={cut ? "group cursor-scissors outline-none" : undefined}
                {...(cut && {
                  role: "button",
                  tabIndex: 0,
                  "aria-label": "Убрать провод",
                  onClick: () => onCut(w),
                  onKeyDown: (ev: React.KeyboardEvent) => (ev.key === "Enter" || ev.key === "Delete") && onCut(w),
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
        </svg>
      </div>
    </div>
  );
}
