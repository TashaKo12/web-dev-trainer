// The figures of the loading screen: glowing signs of a robot world — gears, chips, eyes, circuit seals.
// Every sign is drawn once in a circle of radius 1 and then scaled; `line` is stroked, `dots` are filled.

type Glyph = { line: Path2D; dots: Path2D };
const TAU = Math.PI * 2;

function make(draw: (line: Path2D, dots: Path2D) => void): Glyph {
  const g = { line: new Path2D(), dots: new Path2D() };
  draw(g.line, g.dots);
  return g;
}
const ring = (p: Path2D, x: number, y: number, r: number) => {
  p.moveTo(x + r, y);
  p.arc(x, y, r, 0, TAU);
};
const polygon = (p: Path2D, n: number, r: number, from = -Math.PI / 2) => {
  for (let i = 0; i < n; i++) p[i ? "lineTo" : "moveTo"](Math.cos(from + (i * TAU) / n) * r, Math.sin(from + (i * TAU) / n) * r);
  p.closePath();
};
const ray = (p: Path2D, angle: number, r1: number, r2: number) => {
  p.moveTo(Math.cos(angle) * r1, Math.sin(angle) * r1);
  p.lineTo(Math.cos(angle) * r2, Math.sin(angle) * r2);
};
const on = (angle: number, r: number) => [Math.cos(angle) * r, Math.sin(angle) * r] as const;

const teeth = (p: Path2D, n: number) => {
  const w = TAU / n;
  for (let i = 0; i < n; i++)
    for (const [k, r] of [[-0.3, 0.76], [-0.2, 1], [0.2, 1], [0.3, 0.76]] as const) p[i || k !== -0.3 ? "lineTo" : "moveTo"](...on((i + k) * w, r));
  p.closePath();
};

function build() {
  return {
    gear: make((l, d) => {
      teeth(l, 9);
      ring(l, 0, 0, 0.42);
      for (let i = 0; i < 3; i++) ray(l, -Math.PI / 2 + (i * TAU) / 3, 0.42, 0.16);
      ring(d, 0, 0, 0.16);
    }),
    /** The big wheel in the middle, empty: the eye looks out of it. */
    wheel: make((l, d) => {
      teeth(l, 12);
      ring(l, 0, 0, 0.68);
      for (let i = 0; i < 12; i++) ring(d, ...on((i * TAU) / 12, 0.84), 0.025);
    }),
    chip: make((l, d) => {
      l.roundRect(-0.62, -0.62, 1.24, 1.24, 0.14);
      l.roundRect(-0.3, -0.3, 0.6, 0.6, 0.08);
      for (const k of [-0.36, 0, 0.36])
        for (const s of [-1, 1]) {
          l.moveTo(k, s * 0.62);
          l.lineTo(k, s * 0.92);
          l.moveTo(s * 0.62, k);
          l.lineTo(s * 0.92, k);
          ring(d, k, s * 0.95, 0.06);
          ring(d, s * 0.95, k, 0.06);
        }
      ring(d, 0, 0, 0.12);
    }),
    robot: make((l, d) => {
      l.roundRect(-0.72, -0.5, 1.44, 1.14, 0.28);
      l.roundRect(-0.5, -0.24, 1, 0.5, 0.2);
      l.moveTo(0, -0.5);
      l.lineTo(0, -0.84);
      l.moveTo(-0.26, 0.45);
      l.lineTo(0.26, 0.45);
      for (const s of [-1, 1]) {
        l.moveTo(s * 0.72, -0.1);
        l.lineTo(s * 0.92, -0.1);
        l.lineTo(s * 0.92, 0.26);
        l.lineTo(s * 0.72, 0.26);
        ring(d, s * 0.22, 0.01, 0.11);
      }
      ring(d, 0, -0.92, 0.1);
    }),
    /** A seal: a triangle in two circles, with lights in the corners. */
    seal: make((l, d) => {
      ring(l, 0, 0, 1);
      ring(l, 0, 0, 0.84);
      polygon(l, 3, 0.84);
      ring(l, 0, 0, 0.24);
      for (let i = 0; i < 3; i++) {
        ring(d, ...on(-Math.PI / 2 + (i * TAU) / 3, 0.84), 0.09);
        ray(l, Math.PI / 2 + (i * TAU) / 3, 0.24, 0.42);
      }
      for (let i = 0; i < 12; i++) ray(l, (i * TAU) / 12, 0.84, 0.92);
      ring(d, 0, 0, 0.1);
    }),
    eye: make((l, d) => {
      l.moveTo(-1, 0);
      l.quadraticCurveTo(0, -0.95, 1, 0);
      l.quadraticCurveTo(0, 0.95, -1, 0);
      ring(l, 0, 0, 0.36);
      for (let i = 0; i < 8; i++) ray(l, (i * TAU) / 8, 0.22, 0.36);
      for (const a of [-2.1, -1.57, -1.04]) ray(l, a, 0.68, 0.92);
      ring(d, 0, 0, 0.15);
    }),
    /** A crystal of a circuit: lines run from the core to the corners. */
    core: make((l, d) => {
      polygon(l, 6, 1);
      polygon(l, 6, 0.4);
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI / 2 + (i * TAU) / 6;
        ray(l, a, 0.4, i % 2 ? 0.7 : 1);
        if (i % 2) ring(l, ...on(a, 0.77), 0.07);
        else ring(d, ...on(a, 1), 0.08);
      }
      ring(d, 0, 0, 0.14);
    }),
    bolt: make((l) => {
      const pts = [[0.18, -1], [-0.52, 0.14], [-0.06, 0.14], [-0.2, 1], [0.52, -0.2], [0.06, -0.2]];
      pts.forEach(([x, y], i) => l[i ? "lineTo" : "moveTo"](x, y));
      l.closePath();
    }),
    /** The scale around the middle: long and short marks, like on an old device. */
    scale: make((l, d) => {
      ring(l, 0, 0, 1);
      for (let i = 0; i < 60; i++) ray(l, (i * TAU) / 60, i % 5 ? 0.95 : 0.89, 1);
      for (let i = 0; i < 4; i++) ring(d, ...on((i * TAU) / 4, 1), 0.03);
    }),
    /** A broken ring with sockets on the ends. */
    track: make((l, d) => {
      for (let i = 0; i < 3; i++) {
        const a = (i * TAU) / 3;
        l.moveTo(...on(a, 1));
        l.arc(0, 0, 1, a, a + 1.6);
        ring(d, ...on(a, 1), 0.035);
        ring(d, ...on(a + 1.6, 1), 0.035);
        ray(l, a + 0.8, 1, 0.9);
      }
    }),
  };
}
type Name = keyof ReturnType<typeof build>;
let glyphs: ReturnType<typeof build> | null = null;

const COLORS = {
  dark: { cyan: "#22e6ff", violet: "#b794ff", pink: "#ff5fc4", gold: "#ffd45e", mint: "#4dffc3" },
  light: { cyan: "#0284c7", violet: "#6d28d9", pink: "#db2777", gold: "#d97706", mint: "#059669" },
};
type Color = keyof typeof COLORS.dark;

/** x, y — parts of the screen; size — the radius, part of its smaller side; turn — how fast it turns (0: only sways). */
const FAR: { x: number; y: number; size: number; sign: Name; color: Color; turn: number; at: number }[] = [
  { x: 0.11, y: 0.19, size: 0.085, sign: "gear", color: "cyan", turn: 0.5, at: 0 },
  { x: 0.31, y: 0.12, size: 0.045, sign: "bolt", color: "gold", turn: 0, at: 160 },
  { x: 0.7, y: 0.12, size: 0.055, sign: "chip", color: "mint", turn: 0, at: 80 },
  { x: 0.9, y: 0.21, size: 0.095, sign: "seal", color: "pink", turn: -0.35, at: 200 },
  { x: 0.07, y: 0.52, size: 0.06, sign: "eye", color: "violet", turn: 0, at: 240 },
  { x: 0.94, y: 0.55, size: 0.055, sign: "core", color: "cyan", turn: 0.6, at: 120 },
  { x: 0.14, y: 0.83, size: 0.1, sign: "seal", color: "violet", turn: 0.3, at: 60 },
  { x: 0.35, y: 0.9, size: 0.05, sign: "core", color: "mint", turn: -0.7, at: 260 },
  { x: 0.66, y: 0.89, size: 0.06, sign: "gear", color: "gold", turn: -0.6, at: 180 },
  { x: 0.87, y: 0.83, size: 0.08, sign: "robot", color: "cyan", turn: 0, at: 40 },
];
/** The small signs circling around the middle. */
const ORBIT: [Name, Color][] = [["gear", "gold"], ["eye", "pink"], ["chip", "mint"], ["bolt", "gold"], ["core", "cyan"], ["seal", "violet"]];

/** 0 → 1 with a small jump over the edge. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

/** gone: 0…1 — the signs are carried away from the middle together with the smoke. */
export function drawGlyphs(c: CanvasRenderingContext2D, w: number, h: number, ms: number, theme: "dark" | "light", gone: number) {
  glyphs ??= build();
  const all = glyphs;
  c.clearRect(0, 0, w, h);
  if (gone >= 1) return;
  const side = Math.min(w, h);
  const s = ms / 1000;
  const push = 1 + gone * gone * 1.6;
  const base = c.getTransform();
  const thin = Math.max(1.5, side * 0.0028);
  c.lineJoin = c.lineCap = "round";

  const sign = (name: Name, fx: number, fy: number, size: number, color: Color, angle: number, seed = 0) => {
    const r = size * side * (1 + gone * 0.5);
    if (r <= 0) return;
    const paint = COLORS[theme][color];
    const { line, dots } = all[name];
    // it breathes, and sometimes blinks like an old lamp
    const alive = 0.88 + 0.12 * Math.sin(s * 5 + seed * 2.1) - (Math.sin(s * 23 + seed * 7) > 0.97 ? 0.35 : 0);
    const alpha = (1 - gone) ** 1.2 * alive;
    c.save();
    c.translate(w / 2 + (fx - w / 2) * push, h / 2 + (fy - h / 2) * push);
    c.rotate(angle);
    c.scale(r, r);
    c.strokeStyle = c.fillStyle = paint;
    // the glow: wide and faint strokes under the bright one
    for (const [wide, a] of [[9, 0.1], [5, 0.18], [2.6, 0.35]] as const) {
      c.globalAlpha = alpha * a;
      c.lineWidth = (thin * wide) / r;
      c.stroke(line);
    }
    c.globalAlpha = alpha;
    c.lineWidth = (thin * 1.25) / r;
    c.stroke(line);
    c.fill(dots);
    if (theme === "dark") {
      // a white-hot thread inside
      c.strokeStyle = c.fillStyle = "#fff";
      c.globalAlpha = alpha * 0.75;
      c.lineWidth = (thin * 0.5) / r;
      c.stroke(line);
    }
    c.restore();
  };

  FAR.forEach((f, i) => sign(f.sign, f.x * w, f.y * h, f.size * pop((ms - f.at) / 500), f.color, f.turn ? f.turn * s + i : Math.sin(s * 1.6 + i) * 0.14, i));

  const x = w / 2;
  const y = h / 2;
  const grow = (after: number) => pop((ms - after) / 600);
  sign("scale", x, y, 0.285 * grow(0), "violet", s * 0.25, 20);
  sign("track", x, y, 0.245 * grow(60), "cyan", -s * 0.8, 21);
  sign("wheel", x, y, 0.125 * grow(120), "violet", s * 0.6, 22);
  sign("eye", x, y, 0.072 * grow(200), "cyan", Math.sin(s * 1.3) * 0.1, 23);
  ORBIT.forEach(([name, color], i) => {
    const a = (i / ORBIT.length) * TAU + s * 0.7 - Math.PI / 2;
    const r = side * 0.185 * grow(i * 50);
    sign(name, x + Math.cos(a) * r, y + Math.sin(a) * r, 0.03 * grow(i * 50), color, Math.sin(s * 2 + i) * 0.25, 30 + i);
  });
  c.setTransform(base);
}
