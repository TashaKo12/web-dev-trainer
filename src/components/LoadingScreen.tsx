import { useEffect, useRef } from "react";
import { gearCursor } from "../lib/cursors";
import { drawGlyphs } from "./loadingGlyphs";

// The loading screen: everything is in smoke, glowing signs of a robot world float above it; then the smoke drifts apart
// from the middle and the site shows through.
// Three canvases: the sky with a growing ragged hole, the smoke (a small picture, stretched: soft by itself) and the signs.

/** The smoke only swirls. */
const SHOW_MS = 1150;
/** And then clears away. */
const CLEAR_MS = 2000;

const SKY = { dark: ["#0b0a16", "#17122e", "#0a0e1a"], light: ["#f6f7fc", "#eae8fb", "#f3f4f9"] };
/** The colours of the smoke: thin, thick, and a tint here and there. */
const SMOKE = {
  dark: [[46, 38, 96], [190, 180, 240], [214, 120, 200]],
  light: [[226, 224, 250], [150, 138, 222], [232, 160, 212]],
};
const ease = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Soft cloudy noise, N × N, which repeats itself without a seam: 0…1. */
const N = 256;
function clouds() {
  const out = new Float32Array(N * N);
  let sum = 0;
  for (let cells = 4, weight = 1; cells <= 64; cells *= 2, weight *= 0.5) {
    const dots = Float32Array.from({ length: cells * cells }, Math.random);
    const step = cells / N;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const x0 = Math.floor(x * step);
        const y0 = Math.floor(y * step);
        const fx = ease(0, 1, x * step - x0);
        const fy = ease(0, 1, y * step - y0);
        const x1 = (x0 + 1) % cells;
        const y1 = (y0 + 1) % cells;
        const top = dots[y0 * cells + x0] * (1 - fx) + dots[y0 * cells + x1] * fx;
        const low = dots[y1 * cells + x0] * (1 - fx) + dots[y1 * cells + x1] * fx;
        out[y * N + x] += (top * (1 - fy) + low * fy) * weight;
      }
    sum += weight;
  }
  // the sum of noises keeps near the middle: stretch it
  for (let i = 0; i < out.length; i++) out[i] = ease(0.18, 0.82, out[i] / sum);
  return out;
}

function drawSky(c: CanvasRenderingContext2D, w: number, h: number, theme: "dark" | "light") {
  c.globalCompositeOperation = "source-over";
  const sky = c.createLinearGradient(0, 0, 0, h);
  SKY[theme].forEach((color, i) => sky.addColorStop(i / 2, color));
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
}

export function LoadingScreen({ onDone }: { onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLCanvasElement>(null);
  const smokeRef = useRef<HTMLCanvasElement>(null);
  const signsRef = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const finish = () => done.current();
    const root = box.current!;
    const scene = sceneRef.current!;
    const smoke = smokeRef.current!;
    const c = scene.getContext("2d");
    const d = smoke.getContext("2d");
    const signs = signsRef.current!;
    const g = signs.getContext("2d");
    const w = (scene.width = window.innerWidth);
    const h = (scene.height = window.innerHeight);
    const sharp = Math.min(2, window.devicePixelRatio || 1); // thin lines stay crisp on a phone
    signs.width = w * sharp;
    signs.height = h * sharp;
    g?.scale(sharp, sharp);
    // the smoke is counted on a small picture: about 200 points on the longer side
    const scale = Math.max(w, h) / 200;
    const cols = (smoke.width = Math.max(2, Math.round(w / scale)));
    const rows = (smoke.height = Math.max(2, Math.round(h / scale)));
    const holes = document.createElement("canvas");
    holes.width = cols;
    holes.height = rows;
    const m = holes.getContext("2d");
    if (!c || !d || !m || !g) {
      const t = setTimeout(finish, 0);
      return () => clearTimeout(t);
    }
    const theme = document.documentElement.classList.contains("dark") ? "dark" : "light";
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const noise = calm ? null : clouds();
    const cover = m.createImageData(cols, rows); // what is left of the scene
    const puff = d.createImageData(cols, rows);
    const [thin, thick, tint] = SMOKE[theme];

    const start = performance.now();
    let frame = 0;
    let shownGear = "";
    let clearAt = 0; // 0 — the smoke only swirls

    function clear() {
      if (clearAt) return;
      clearAt = performance.now();
      root.style.pointerEvents = "none"; // the site below can be used at once
    }

    /** sec — since the beginning; t: 0 — the smoke is everywhere, 1 — the last wisp has gone. */
    function drawSmoke(sec: number, t: number) {
      const at = (x: number, y: number) => noise![((Math.floor(y) & (N - 1)) << 8) | (Math.floor(x) & (N - 1))];
      const far = Math.hypot(cols, rows) / 2;
      const open = t * (0.4 + 0.6 * t); // slow at first, then wider and wider
      const front = -0.38 + 1.95 * open;
      const grow = 1 / (0.8 + sec * 0.1 + open * 1.1); // the curls get bigger as the smoke spreads
      const fade = 1 - ease(0.6, 1, t);
      for (let y = 0, i = 0; y < rows; y++)
        for (let x = 0; x < cols; x++, i += 4) {
          const px = x - cols / 2;
          const py = y - rows / 2;
          const r = Math.hypot(px, py) / far;
          // the smoke turns a little around the middle and rises
          const turn = (1.15 - Math.min(1, r)) * (sec * 0.3 + open * 0.9);
          const cos = Math.cos(turn);
          const sin = Math.sin(turn);
          const qx = (px * cos - py * sin) * grow;
          const qy = (px * sin + py * cos) * grow + sec * 9;
          const bend = at(qx * 0.8 + 90, qy * 0.8 + 40) - 0.5;
          const n = at(qx * 1.25 + bend * 34, qy * 1.25 - bend * 34);
          const e = front - r + (0.5 - n) * 0.5 + bend * 0.2; // thin places clear first, thick curls stay longer
          cover.data[i + 3] = 255 * (1 - ease(0, 0.4, e));
          const body = (1 - ease(0.05, 0.95, e)) * (0.35 + 0.65 * n) * fade;
          const pink = ease(0.05, 0.45, bend) * 0.4;
          for (let k = 0; k < 3; k++) {
            const base = thin[k] + (thick[k] - thin[k]) * n;
            puff.data[i + k] = base + (tint[k] - base) * pink;
          }
          puff.data[i + 3] = 240 * body;
        }
      m!.putImageData(cover, 0, 0);
      d!.putImageData(puff, 0, 0);
      if (!t) return;
      c!.globalCompositeOperation = "destination-in";
      c!.imageSmoothingQuality = "high";
      c!.drawImage(holes, 0, 0, w, h);
    }

    function tick(now: number) {
      const ms = now - start;
      const gear = gearCursor(calm ? 0 : Math.max(0, ms));
      if (gear !== shownGear) root.style.cursor = shownGear = gear;
      if (!clearAt && ms >= SHOW_MS) clear();
      const t = clearAt ? Math.max(0, (now - clearAt) / (calm ? 300 : CLEAR_MS)) : 0;
      if (t >= 1) return finish();
      draw(Math.max(0, ms), t);
      frame = requestAnimationFrame(tick);
    }
    function draw(ms: number, t: number) {
      if (calm) {
        // no movement: a still picture that fades away
        if (!t) {
          drawSky(c!, w, h, theme);
          drawGlyphs(g!, w, h, SHOW_MS, theme, 0);
        }
        root.style.opacity = String(1 - t);
        return;
      }
      drawSky(c!, w, h, theme);
      drawSmoke(ms / 1000, t);
      drawGlyphs(g!, w, h, ms + 200, theme, t);
    }
    // the first picture at once, so the site does not flash before it
    draw(0, 0);
    frame = requestAnimationFrame(tick);
    // in a background tab nothing is drawn: the screen must still go away
    const guard = setTimeout(finish, SHOW_MS + CLEAR_MS + 1500);

    // a click or any key: the smoke clears at once
    root.addEventListener("click", clear);
    window.addEventListener("keydown", clear);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(guard);
      root.removeEventListener("click", clear);
      window.removeEventListener("keydown", clear);
    };
  }, []);

  return (
    <div ref={box} className="fixed inset-0 z-50 overflow-hidden" role="status" aria-label="Загрузка">
      <canvas ref={sceneRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={smokeRef} className="absolute inset-0 h-full w-full" />
      <canvas ref={signsRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
}
