// The mouse turns into little pictures: a gear while the site loads, a flower that grows while a letter or the theory
// is being read, tools on the table of «Искра». Where a picture cannot be shown, the usual cursor stays.
// On a phone there is no cursor, so nothing changes there.

const SIZE = 36;

/** x, y — the point that clicks. A white edge keeps it seen on any background. */
function cursor(shape: string, x: number, y: number, fallback: string, turn = 0) {
  const body = `<g transform='rotate(${turn} 18 18)'>${shape}</g>`;
  const svg =
    `<svg xmlns='http://www.w3.org/2000/svg' width='${SIZE}' height='${SIZE}' viewBox='0 0 36 36' stroke-linecap='round' stroke-linejoin='round'>` +
    `<g style='filter:drop-shadow(0 0 .8px #fff) drop-shadow(0 0 .8px #fff) drop-shadow(0 0 .8px #fff)'>${body}</g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${x} ${y}, ${fallback}`;
}

// ── the gear ──
const TEETH = 8;
const GEAR_FRAMES = 6;
const gearShape =
  Array.from({ length: TEETH }, (_, i) => `<rect x='15' y='3' width='6' height='8' rx='1.5' fill='#7c3aed' transform='rotate(${(i * 360) / TEETH} 18 18)'/>`).join("") +
  `<circle cx='18' cy='18' r='11' fill='#7c3aed'/><circle cx='18' cy='18' r='5.5' fill='#22d3ee'/><circle cx='18' cy='18' r='2.2' fill='#fff'/>`;
const gears = Array.from({ length: GEAR_FRAMES }, (_, i) => cursor(gearShape, 18, 18, "progress", (i * 360) / TEETH / GEAR_FRAMES));
/** The gear of this moment: it looks turning when asked again and again. */
export const gearCursor = (ms: number) => gears[Math.floor(ms / 70) % GEAR_FRAMES];

// ── the flower: a seed, a sprout, leaves, a bud, a flower ──
const ground = `<path d='M7 33 Q18 25 29 33 Z' fill='#92400e'/>`;
const stem = (top: number) => `<path d='M18 30 V${top}' stroke='#16a34a' stroke-width='2.6' fill='none'/>`;
const leaf = (y: number, side: 1 | -1, size = 7) => `<path d='M18 ${y} q${side * size * 0.5} ${-size} ${side * size} ${-size * 0.6} q${-side * size * 0.2} ${size * 0.7} ${-side * size} ${size * 0.6}z' fill='#22c55e'/>`;
const petals = (y: number, r: number, away: number) =>
  Array.from({ length: 6 }, (_, i) => {
    const a = (i * Math.PI) / 3;
    return `<circle cx='${(18 + Math.cos(a) * away).toFixed(1)}' cy='${(y + Math.sin(a) * away).toFixed(1)}' r='${r}' fill='${i % 2 ? "#f472b6" : "#ec4899"}'/>`;
  }).join("") + `<circle cx='18' cy='${y}' r='${r * 0.85}' fill='#fde047'/>`;
const FLOWER = [
  `${ground}<ellipse cx='18' cy='28' rx='3.4' ry='2.4' fill='#fbbf24'/>`,
  `${ground}${stem(24)}${leaf(25, 1, 5)}${leaf(25, -1, 5)}`,
  `${ground}${stem(18)}${leaf(27, 1)}${leaf(23, -1)}`,
  `${ground}${stem(14)}${leaf(27, 1)}${leaf(23, -1)}<path d='M18 6 Q24 12 18 17 Q12 12 18 6Z' fill='#ec4899'/><path d='M13.5 13 Q18 19 22.5 13 L18 18Z' fill='#16a34a'/>`,
  `${ground}${stem(13)}${leaf(27, 1)}${leaf(23, -1)}${petals(11, 2.8, 3.6)}`,
  `${ground}${stem(13)}${leaf(27, 1, 8)}${leaf(23, -1, 8)}${petals(11, 4, 5.6)}`,
];
const flowers = FLOWER.map((f) => cursor(f, 18, 11, "wait"));

/** The flower while something is being read: 0 — a seed … 1 — in full bloom; null — the usual cursor. */
export function growFlower(grown: number | null) {
  const root = document.documentElement;
  if (grown === null) delete root.dataset.flower;
  else root.dataset.flower = String(Math.min(FLOWER.length - 1, Math.floor(Math.max(0, grown) * (FLOWER.length - 1))));
}

// ── the tools of «Искра»: drawn looking up, then turned to the left, like an arrow ──
const TURN = -35;
const TIP: [number, number] = [9, 6];
const plug = cursor(
  `<path d='M14 10 V3 M22 10 V3' stroke='#64748b' stroke-width='3'/><path d='M10 10 H26 V16 Q26 22 18 22 Q10 22 10 16Z' fill='#f59e0b'/><path d='M18 22 Q18 28 22 29 Q26 30 25 34' stroke='#334155' stroke-width='3' fill='none'/>`,
  ...TIP,
  "crosshair",
  TURN,
);
const scissors = cursor(
  `<path d='M12 3 L21 22 M24 3 L15 22' stroke='#64748b' stroke-width='3.4'/><circle cx='13' cy='26.5' r='4.2' fill='none' stroke='#e11d48' stroke-width='3'/><circle cx='23' cy='26.5' r='4.2' fill='none' stroke='#e11d48' stroke-width='3'/><circle cx='18' cy='15.5' r='1.4' fill='#0f172a'/>`,
  ...TIP,
  "pointer",
  TURN,
);
const wrench = cursor(`<path d='M12 3 V9 L18 13 L24 9 V3 Q29 7 27 12 Q25 16 21 17 V31 Q18 35 15 31 V17 Q11 16 9 12 Q7 7 12 3Z' fill='#64748b'/><circle cx='18' cy='29.5' r='1.5' fill='#e2e8f0'/>`, ...TIP, "default", TURN);

/** Adds the pictures to the page: the classes cursor-plug, cursor-scissors, cursor-wrench and the growing flower. */
export function installCursors() {
  const style = document.createElement("style");
  style.textContent = [
    `.cursor-plug{cursor:${plug}}`,
    `.cursor-scissors{cursor:${scissors}}`,
    `.cursor-wrench{cursor:${wrench}}`,
    ...flowers.map((f, i) => `html[data-flower="${i}"] main,html[data-flower="${i}"] main *{cursor:${f}!important}`),
  ].join("\n");
  document.head.append(style);
}
