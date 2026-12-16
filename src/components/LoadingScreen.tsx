import { useEffect, useRef } from "react";

// The loading screen: geometric figures for a moment, then the whole screen crumbles into dust and the site shows through.
// Drawn on two canvases: the scene (pieces of it are wiped away) and the dust flying above it.

const SHOW_MS = 1200;
const DUST_MS = 900;
/** How long one speck of dust flies. */
const SPECK_MS = 650;

const COLORS = ["#818cf8", "#a78bfa", "#f472b6", "#38bdf8", "#34d399", "#fbbf24", "#fb7185"];

/** x, y — parts of the screen; size — part of its smaller side; sides: 0 — a circle, 5.5 — a star. */
type Figure = { x: number; y: number; size: number; sides: number; color: string; filled?: boolean; turn: number; at: number };

const FAR: Figure[] = [
  { x: 0.1, y: 0.18, size: 0.09, sides: 3, color: COLORS[0], turn: 0.5, at: 0 },
  { x: 0.28, y: 0.1, size: 0.035, sides: 0, color: COLORS[2], filled: true, turn: 0, at: 120 },
  { x: 0.72, y: 0.12, size: 0.06, sides: 4, color: COLORS[3], turn: -0.6, at: 60 },
  { x: 0.91, y: 0.22, size: 0.1, sides: 6, color: COLORS[1], turn: 0.4, at: 150 },
  { x: 0.06, y: 0.52, size: 0.05, sides: 5, color: COLORS[4], filled: true, turn: 0.8, at: 180 },
  { x: 0.95, y: 0.56, size: 0.04, sides: 3, color: COLORS[5], filled: true, turn: -0.9, at: 90 },
  { x: 0.14, y: 0.83, size: 0.11, sides: 0, color: COLORS[3], turn: 0, at: 40 },
  { x: 0.36, y: 0.91, size: 0.045, sides: 4, color: COLORS[6], filled: true, turn: 0.7, at: 200 },
  { x: 0.67, y: 0.9, size: 0.07, sides: 5, color: COLORS[4], turn: -0.5, at: 130 },
  { x: 0.87, y: 0.84, size: 0.06, sides: 5.5, color: COLORS[5], turn: 0.6, at: 20 },
];
/** The figures circling in the middle. */
const ORBIT = [0, 3, 4, 5, 6, 5.5, 4];

function trace(c: CanvasRenderingContext2D, sides: number, r: number) {
  c.beginPath();
  if (!sides) {
    c.arc(0, 0, r, 0, Math.PI * 2);
    return;
  }
  const star = sides === 5.5;
  const n = star ? 10 : sides;
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const k = star && i % 2 ? r * 0.45 : r;
    c.lineTo(Math.cos(a) * k, Math.sin(a) * k);
  }
  c.closePath();
}

/** 0 → 1 with a small jump over the edge. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);

const SKY = { dark: ["#0b0a16", "#17122e", "#0a0e1a"], light: ["#f6f7fc", "#eae8fb", "#f3f4f9"] };
/** The dust of the empty places; a figure crumbles into its own colour. */
const EMPTY_DUST = { dark: ["#6d66c9", "#443d8c"], light: ["#a5b4fc", "#c4b5fd"] };

function drawScene(c: CanvasRenderingContext2D, w: number, h: number, ms: number, theme: "dark" | "light") {
  const sky = c.createLinearGradient(0, 0, 0, h);
  SKY[theme].forEach((color, i) => sky.addColorStop(i / 2, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);

  const side = Math.min(w, h);
  const s = ms / 1000;
  const figure = (x: number, y: number, r: number, f: { sides: number; color: string; filled?: boolean }, angle: number, alpha = 1) => {
    if (r <= 0) return;
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.globalAlpha = alpha;
    c.lineJoin = "round";
    trace(c, f.sides, r);
    if (f.filled) {
      c.fillStyle = f.color;
      c.fill();
    } else {
      c.strokeStyle = f.color;
      c.lineWidth = Math.max(2, side * 0.005);
      c.stroke();
    }
    c.restore();
  };

  for (const f of FAR) figure(f.x * w, f.y * h, f.size * side * pop((ms - f.at) / 450), f, f.turn * s + f.x * 5, (f.filled ? 0.55 : 0.45) + (theme === "light" ? 0.2 : 0));

  const x = w / 2;
  const y = h / 2;
  figure(x, y, side * 0.25 * pop(ms / 500), { sides: 6, color: "#6366f1" }, s * 0.5, 0.55);
  figure(x, y, side * 0.055 * pop((ms - 80) / 500), { sides: 3, color: theme === "dark" ? "#c4b5fd" : "#8b5cf6" }, -s * 1.4, 0.9);
  figure(x, y, side * 0.1 * pop((ms - 80) / 500), { sides: 4, color: "#818cf8" }, s * 0.9, 0.9);
  ORBIT.forEach((sides, i) => {
    const a = (i / ORBIT.length) * Math.PI * 2 + s * 1.3 - Math.PI / 2;
    const r = side * 0.175 * pop((ms - i * 40) / 500);
    figure(x + Math.cos(a) * r, y + Math.sin(a) * r, side * 0.027 * pop((ms - i * 40) / 400), { sides, color: COLORS[i], filled: true }, s * 2 + i);
  });
}

type Speck = { x: number; y: number; vx: number; vy: number; size: number; born: number; color: string };

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const finish = () => done.current();
    const root = box.current!;
    const scene = sceneRef.current!;
    const dust = dustRef.current!;
    const c = scene.getContext("2d");
    const d = dust.getContext("2d");
    if (!c || !d) {
      const t = setTimeout(finish, 0);
      return () => clearTimeout(t);
    }
    const w = (scene.width = dust.width = window.innerWidth);
    const h = (scene.height = dust.height = window.innerHeight);
    const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const start = performance.now();
    let frame = 0;
    let crumbleAt = 0; // 0 — the figures are still shown
    let cells: { x: number; y: number; at: number; figure: boolean; color: string }[] = [];
    let next = 0;
    let specks: Speck[] = [];
    // the pieces of the screen: small on a phone, not too many on a big monitor
    const cell = Math.max(4, Math.round(Math.sqrt((w * h) / 42000)));

    function crumble() {
      if (crumbleAt) return;
      crumbleAt = performance.now();
      root.style.pointerEvents = "none"; // the site below can be used at once
      // one pixel for every piece: a small copy is read much quicker than the whole screen
      const cols = Math.ceil(w / cell);
      const rows = Math.ceil(h / cell);
      const copy = document.createElement("canvas");
      copy.width = cols;
      copy.height = rows;
      const small = copy.getContext("2d")!;
      small.imageSmoothingEnabled = false;
      small.drawImage(scene, 0, 0, cols * cell, rows * cell, 0, 0, cols, rows);
      const px = small.getImageData(0, 0, cols, rows).data;
      const empty = EMPTY_DUST[theme];
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          const [red, green, blue] = px.subarray((row * cols + col) * 4);
          const figure = theme === "dark" ? red + green + blue > 170 : Math.max(red, green, blue) - Math.min(red, green, blue) > 45;
          // it starts on the left and goes to the right, with a ragged edge
          const at = ((col / cols) * 0.62 + (row / rows) * 0.08 + Math.random() * 0.3) * (DUST_MS - SPECK_MS * 0.35);
          cells.push({ x: col * cell, y: row * cell, at, figure, color: figure ? `rgb(${red},${green},${blue})` : empty[Math.random() < 0.5 ? 0 : 1] });
        }
      cells.sort((a, b) => a.at - b.at);
    }

    function tick(now: number) {
      if (!crumbleAt) {
        drawScene(c!, w, h, calm ? SHOW_MS : now - start, theme);
        if (now - start >= SHOW_MS) crumble();
      } else {
        const t = now - crumbleAt;
        if (calm) root.style.opacity = String(Math.max(0, 1 - t / 300));
        else {
          for (; next < cells.length && cells[next].at <= t; next++) {
            const p = cells[next];
            c!.clearRect(p.x, p.y, cell, cell);
            // a speck from every piece of a figure and from some of the empty ones
            if (p.figure || Math.random() < 0.22)
              specks.push({ x: p.x, y: p.y, vx: 40 + Math.random() * 190, vy: -110 + Math.random() * 130, size: cell * (0.3 + Math.random() * 0.45), born: t, color: p.color });
          }
          d!.clearRect(0, 0, w, h);
          specks = specks.filter((s) => t - s.born < SPECK_MS);
          for (const s of specks) {
            const age = (t - s.born) / SPECK_MS;
            const sec = (t - s.born) / 1000;
            d!.globalAlpha = (1 - age) ** 1.5;
            d!.fillStyle = s.color;
            const size = s.size * (1 - age * 0.6);
            d!.fillRect(s.x + s.vx * sec * (1 + age), s.y + s.vy * sec + Math.sin(sec * 9 + s.y) * 5, size, size);
          }
        }
        if (calm ? t > 300 : next >= cells.length && !specks.length) return finish();
      }
      frame = requestAnimationFrame(tick);
    }
    // the first picture at once, so the site does not flash before it
    drawScene(c, w, h, calm ? SHOW_MS : 0, theme);
    frame = requestAnimationFrame(tick);
    // in a background tab nothing is drawn: the screen must still go away
    const guard = setTimeout(finish, SHOW_MS + DUST_MS + SPECK_MS + 1500);

    // a click or any key goes straight to the dust
    root.addEventListener("click", crumble);
    window.addEventListener("keydown", crumble);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(guard);
      root.removeEventListener("click", crumble);
      window.removeEventListener("keydown", crumble);
      cells = [];
      specks = [];
    };
  }, []);

  return (
    <div ref={box} className="fixed inset-0 z-50 overflow-hidden" role="status" aria-label="Загрузка">
      <canvas ref={sceneRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={dustRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
