// «Искра»: what happens in the circuit the child has built, and the block program of Bolt's controller.
// Real laws with friendly numbers: every wire, lamp and motor is a resistor, batteries are sources;
// the voltages are found from "as much current comes to a point as leaves it".

export type Kind = "battery" | "lamp" | "switch" | "button" | "buzzer" | "motor" | "led" | "resistor" | "slot" | "cpu";
export type Part = {
  id: string;
  kind: Kind;
  /** The middle of the part on the board (10 × 6 cells). */
  x: number;
  y: number;
  vertical?: boolean;
  /** The first end is on the right (or at the bottom). */
  flip?: boolean;
  /** «глаз», «мотор»: used in the messages. */
  name: string;
  color?: string;
  /** battery: how many cells of 3 V; `adjust` — the child may change it. */
  cells?: number;
  adjust?: boolean;
  /** lamp, buzzer, motor: the voltage it is made for. */
  need?: number;
  /** resistor. */
  ohms?: number;
  /** switch: closed at the start. */
  closed?: boolean;
};

/** Ends of a part: "lamp.a" and "lamp.b". battery: a is −, b is +. led and motor: a is +, b is −. cpu: 1, 2, K, -. */
export type End = string;
export type Wire = { a: End; b: End; /** Cannot be taken off. */ fixed?: boolean; broken?: boolean; /** Its number in the box of colours: a wire keeps it while it is taken off and put back. */ color?: number };
/** The first colour no wire on the board has. */
export const freeColor = (wires: Wire[]) => {
  let n = 0;
  while (wires.some((w) => w.color === n)) n++;
  return n;
};

export type Item = { id: string; emoji: string; name: string; conducts: boolean };

/** Everything the child can change. */
export type Setup = {
  wires: Wire[];
  cells: Record<string, number>;
  ohms: Record<string, number>;
  items: Record<string, string | null>;
  closed: Record<string, boolean>;
};

export const CELL_V = 3;
export const MAX_CELLS = 3;
export const MAX_OHMS = 10;
const PIN_V = 3;
const R_WIRE = 0.002;
const R_SOURCE = 0.02;
const R_DEVICE = 10;
const R_LED = 1;
const SHORT_A = 15;

export const endsOf = (p: Part): End[] => (p.kind === "cpu" ? ["1", "2", "K", "-"] : ["a", "b"]).map((e) => `${p.id}.${e}`);

export type PartState = "off" | "weak" | "ok" | "back" | "burnt";
export type Live = {
  /** The current in every wire, from a to b. */
  flow: number[];
  parts: Record<string, { state: PartState; volts: number; amps: number }>;
  short: boolean;
};

/** Gauss with the choice of the biggest element. */
function solveLinear(m: number[][], r: number[]) {
  const n = r.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let k = i + 1; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k;
    [m[i], m[p]] = [m[p], m[i]];
    [r[i], r[p]] = [r[p], r[i]];
    for (let k = i + 1; k < n; k++) {
      const f = m[k][i] / m[i][i];
      if (!f) continue;
      for (let j = i; j < n; j++) m[k][j] -= f * m[i][j];
      r[k] -= f * r[i];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = r[i];
    for (let j = i + 1; j < n; j++) s -= m[i][j] * x[j];
    x[i] = s / m[i][i];
  }
  return x;
}

const conducts = (items: Item[], id: string | null | undefined) => !!items.find((i) => i.id === id)?.conducts;

/** pins — which outputs of the controller are switched on. */
export function solve(parts: Part[], setup: Setup, items: Item[] = [], pins: Record<string, boolean> = {}): Live {
  const ends = parts.flatMap(endsOf);
  const at = new Map(ends.map((e, i) => [e, i]));
  const ledOn = new Map(parts.filter((p) => p.kind === "led").map((p) => [p.id, true]));
  let v: number[] = [];

  for (let round = 0; round < 10; round++) {
    const m = ends.map((_, i) => ends.map((__, j) => (i === j ? 1e-9 : 0)));
    const r = ends.map(() => 0);
    const join = (a: number, b: number, ohms: number) => {
      const g = 1 / ohms;
      m[a][a] += g;
      m[b][b] += g;
      m[a][b] -= g;
      m[b][a] -= g;
    };
    const source = (minus: number, plus: number, volts: number) => {
      join(minus, plus, R_SOURCE);
      r[plus] += volts / R_SOURCE;
      r[minus] -= volts / R_SOURCE;
    };
    for (const w of setup.wires) if (!w.broken) join(at.get(w.a)!, at.get(w.b)!, R_WIRE);
    for (const p of parts) {
      if (p.kind === "cpu") {
        for (const pin of ["1", "2"]) source(at.get(`${p.id}.-`)!, at.get(`${p.id}.${pin}`)!, pins[pin] ? PIN_V : 0);
        continue;
      }
      const a = at.get(`${p.id}.a`)!;
      const b = at.get(`${p.id}.b`)!;
      if (p.kind === "battery") source(a, b, (setup.cells[p.id] ?? p.cells ?? 1) * CELL_V);
      else if (p.kind === "switch" || p.kind === "button") {
        if (setup.closed[p.id]) join(a, b, R_WIRE);
      } else if (p.kind === "slot") {
        if (conducts(items, setup.items[p.id])) join(a, b, R_WIRE);
      } else if (p.kind === "resistor") join(a, b, Math.max(R_WIRE, setup.ohms[p.id] ?? p.ohms ?? 1));
      else if (p.kind === "led") {
        if (ledOn.get(p.id)) join(a, b, R_LED);
      } else join(a, b, R_DEVICE);
    }
    v = solveLinear(m, r);
    // a diode lets the current go one way only
    let changed = false;
    for (const [id, on] of ledOn) {
      const d = v[at.get(`${id}.a`)!] - v[at.get(`${id}.b`)!];
      const next = on ? d > -1e-6 : d > 1e-3;
      if (next !== on) {
        ledOn.set(id, next);
        changed = true;
      }
    }
    if (!changed) break;
  }

  const volts = (e: End) => v[at.get(e)!];
  const out: Live = { flow: setup.wires.map((w) => (w.broken ? 0 : (volts(w.a) - volts(w.b)) / R_WIRE)), parts: {}, short: false };
  for (const p of parts) {
    if (p.kind === "cpu") {
      for (const pin of ["1", "2"]) if (Math.abs((pins[pin] ? PIN_V : 0) - (volts(`${p.id}.${pin}`) - volts(`${p.id}.-`))) / R_SOURCE > SHORT_A) out.short = true;
      continue;
    }
    const d = volts(`${p.id}.a`) - volts(`${p.id}.b`);
    let state: PartState = "off";
    let amps = 0;
    if (p.kind === "battery") {
      amps = ((setup.cells[p.id] ?? p.cells ?? 1) * CELL_V + d) / R_SOURCE;
      if (Math.abs(amps) > SHORT_A) out.short = true;
    } else if (p.kind === "led") {
      amps = ledOn.get(p.id) ? Math.max(0, d) / R_LED : 0;
      state = amps < 0.05 ? "off" : amps < 0.85 ? "weak" : amps <= 1.65 ? "ok" : "burnt";
    } else if (p.kind === "lamp" || p.kind === "buzzer" || p.kind === "motor") {
      amps = d / R_DEVICE;
      const k = Math.abs(d) / (p.need ?? 3);
      state = k < 0.25 ? "off" : k < 0.85 ? "weak" : k > 1.25 ? "burnt" : p.kind === "motor" && d < 0 ? "back" : "ok";
    }
    out.parts[p.id] = { state, volts: Math.abs(d), amps };
  }
  if (out.short) for (const p of Object.values(out.parts)) if (p.state !== "burnt") p.state = "off"; // the battery gives everything to the short way
  return out;
}

/** Does the controller feel the button: is there a way from K to − ? */
export function feelsButton(parts: Part[], setup: Setup, items: Item[] = []): boolean {
  const cpu = parts.find((p) => p.kind === "cpu");
  if (!cpu) return false;
  const links: [End, End][] = setup.wires.filter((w) => !w.broken).map((w) => [w.a, w.b]);
  for (const p of parts)
    if (((p.kind === "switch" || p.kind === "button") && setup.closed[p.id]) || (p.kind === "slot" && conducts(items, setup.items[p.id]))) links.push([`${p.id}.a`, `${p.id}.b`]);
  const seen = new Set([`${cpu.id}.K`]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [a, b] of links)
      if (seen.has(a) !== seen.has(b)) {
        seen.add(a).add(b);
        grew = true;
      }
  }
  return seen.has(`${cpu.id}.-`);
}

// ── the block program ──

export type Block =
  | { id: string; k: "on" | "off"; pin: "1" | "2" }
  | { id: string; k: "wait" }
  | { id: string; k: "repeat"; n: number; body: Block[] }
  | { id: string; k: "if"; body: Block[]; other: Block[] };

export const blocksUsed = (b: Block[]): Block["k"][] => b.flatMap((x) => [x.k, ...(x.k === "repeat" ? blocksUsed(x.body) : x.k === "if" ? [...blocksUsed(x.body), ...blocksUsed(x.other)] : [])]);

const MAX_TICKS = 40;
/** What is switched on in every second. `pressed(t)` — what the controller feels on K in the second t. */
export function runProgram(program: Block[], pressed: (t: number) => boolean): Record<string, boolean>[] {
  const now: Record<string, boolean> = { 1: false, 2: false };
  const ticks: Record<string, boolean>[] = [];
  const exec = (list: Block[]) => {
    for (const b of list) {
      if (ticks.length >= MAX_TICKS) return;
      if (b.k === "if") exec(pressed(ticks.length) ? b.body : b.other);
      else if (b.k === "wait") ticks.push({ ...now });
      else if (b.k === "repeat") for (let i = 0; i < b.n; i++) exec(b.body);
      else now[b.pin] = b.k === "on";
    }
  };
  exec(program);
  return ticks;
}
