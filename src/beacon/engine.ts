// The language of written commands («Маяк», «Рудник», «Космопорт») and the robot that runs them.
// A program is text: one command per line; «повтори N … конец» repeats, «команда имя … конец» makes Pixel's own command.
// Each station knows more words than the one before (see Lang):
//   2 «Маяк» — steps, light, batteries, «повтори», «команда»;
//   3 «Рудник» — «если … иначе … конец», «пока … конец», crystals and stones;
//   4 «Космопорт» — «пусть имя = …», sums, comparisons, numbers given to a command, «скажи».
// Letters are forgiven where a child would trip: any case, «е» for «ё», a colon or a dot at the end, «раз/раза» after numbers.

export type Dir = 0 | 1 | 2 | 3; // 0 up, 1 right, 2 down, 3 left
export type Lang = 2 | 3 | 4;
/** A map: . floor, # wall, o lamp, b battery, x socket, c crystal, k stone, E exit, T computer that waits for a number, 1–9 plates with numbers. */
export type Cell = string;

/** A sum: numbers and names joined by + − *. «число» is the plate under Pixel. */
export type Expr = { k: "num"; v: number } | { k: "var"; name: string } | { k: "plate" } | { k: "bin"; op: "+" | "-" | "*"; a: Expr; b: Expr };
type Thing = "wall" | "exit" | "crystal" | "stone" | "lamp" | "battery";
type CmpOp = ">" | "<" | "=" | ">=" | "<=" | "!=";
export type Cond = { k: "is"; what: Thing; not: boolean; text: string } | { k: "cmp"; op: CmpOp; a: Expr; b: Expr; text: string };

export type Op =
  | { k: "move"; n: Expr; line: number }
  | { k: "left" | "right" | "light" | "take" | "put" | "smash"; line: number }
  | { k: "repeat"; n: Expr; body: Op[]; line: number }
  | { k: "if"; cond: Cond; then: Op[]; else: Op[]; line: number }
  | { k: "while"; cond: Cond; body: Op[]; line: number }
  | { k: "let" | "set"; name: string; value: Expr; line: number }
  | { k: "say"; value: Expr; line: number }
  | { k: "call"; name: string; args: Expr[]; line: number };

export type Fn = { params: string[]; body: Op[] };
export type Parsed = { main: Op[]; fns: Record<string, Fn>; count: number; used: string[]; /** Names as the child wrote them. */ labels: Record<string, string> };
/** `prog` is null when the code has a mistake: then `line` and `msg` tell where and what. */
export type ParseResult = { ok: boolean; prog: Parsed | null; line: number; msg: string };

const WORDS: Record<Lang, string[]> = {
  2: ["вперёд", "налево", "направо", "свети", "возьми", "положи", "повтори", "команда", "конец"],
  3: ["разбей", "если", "иначе", "пока"],
  4: ["пусть", "скажи", "число"],
};
const wordsOf = (lang: Lang) => ([2, 3, 4] as Lang[]).filter((l) => l <= lang).flatMap((l) => WORDS[l]);
const MAX_N = 20;
const NAME = "[а-яa-z_][а-яa-z0-9_]*";
const IS_NAME = new RegExp(`^${NAME}$`);

export const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[−–—]/g, "-")
    .replace(/[:.;]+\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();

function distance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** «Может, ты имел в виду …?» — the closest known word, if it is close enough. */
function guess(word: string, all: string[]) {
  let best = "";
  let bestD = 3;
  for (const w of all) {
    const dd = distance(word, w.replace(/ё/g, "е"));
    if (dd < bestD) {
      best = w;
      bestD = dd;
    }
  }
  return best ? ` Может, ты имел в виду «${best}»?` : "";
}

class Mistake {
  msg: string;
  constructor(msg: string) {
    this.msg = msg;
  }
}

// ── sums and conditions ──

function parseExpr(src: string, use: (name: string) => void): Expr {
  const tokens = src.match(/\d+|[а-яa-z_][а-яa-z0-9_]*|[+\-*()]|\S/g) ?? [];
  let i = 0;
  const atom = (): Expr => {
    const t = tokens[i++];
    if (t === undefined) throw new Mistake("тут не хватает числа или имени.");
    if (/^\d+$/.test(t)) {
      if (Number(t) > 999) throw new Mistake("число слишком большое — возьми поменьше.");
      return { k: "num", v: Number(t) };
    }
    if (t === "(") {
      const e = sum();
      if (tokens[i++] !== ")") throw new Mistake("не хватает закрывающей скобки.");
      return e;
    }
    if (t === "число") return { k: "plate" };
    if (IS_NAME.test(t)) {
      use(t);
      return { k: "var", name: t };
    }
    throw new Mistake(`не понимаю «${t}» — тут нужно число или имя.`);
  };
  const product = (): Expr => {
    let a = atom();
    while (tokens[i] === "*") {
      i++;
      a = { k: "bin", op: "*", a, b: atom() };
    }
    return a;
  };
  const sum = (): Expr => {
    let a = product();
    while (tokens[i] === "+" || tokens[i] === "-") {
      const op = tokens[i++] as "+" | "-";
      a = { k: "bin", op, a, b: product() };
    }
    return a;
  };
  const e = sum();
  if (i < tokens.length) throw new Mistake(`лишнее «${tokens.slice(i).join(" ")}». Между числами нужен знак: +, - или *`);
  return e;
}

const THINGS: { what: Thing; re: RegExp; lang: Lang }[] = [
  { what: "wall", re: /^стен[аыу]$/, lang: 3 },
  { what: "exit", re: /^выхода?$/, lang: 3 },
  { what: "crystal", re: /^кристалл?а?$/, lang: 3 },
  { what: "stone", re: /^(камень|камня)$/, lang: 3 },
  { what: "lamp", re: /^ламп[аы]$/, lang: 3 },
  { what: "battery", re: /^батарейк[аи]$/, lang: 3 },
];

function parseCond(src: string, word: string, lang: Lang, use: (name: string) => void): Cond {
  if (!src) throw new Mistake(`что проверить? Например: ${word} ${word === "пока" ? "не стена" : "стена"}`);
  if (lang >= 4) {
    const s = src.replace(/ больше (?:чем )?/g, " > ").replace(/ меньше (?:чем )?/g, " < ").replace(/ равно /g, " = ");
    const m = s.match(/^(.*?)(>=|<=|!=|==|=|>|<)(.*)$/);
    if (m) return { k: "cmp", op: (m[2] === "==" ? "=" : m[2]) as CmpOp, a: parseExpr(m[1], use), b: parseExpr(m[3], use), text: src };
  }
  const words = src.split(" ").filter((w) => !["впереди", "тут", "здесь"].includes(w));
  const not = words[0] === "не" || words[0] === "нет";
  const rest = (not ? words.slice(1) : words).join(" ");
  const thing = THINGS.find((t) => t.re.test(rest));
  if (!thing) throw new Mistake(`не знаю, как проверить «${src}».${guess(rest, ["стена", "выход", "кристалл", "камень", "лампа", "батарейка"]) || " Можно: стена, выход, кристалл, камень, лампа."}`);
  return { k: "is", what: thing.what, not, text: src };
}

// ── the program ──

type Frame = { kind: "main" | "repeat" | "fn" | "if" | "while"; ops: Op[]; line: number; close?: () => void; hasElse?: boolean; toElse?: () => Op[] };
const BLOCK_WORD: Record<Frame["kind"], string> = { main: "", repeat: "повтори", fn: "команда", if: "если", while: "пока" };

export function parse(src: string, lang: Lang = 2): ParseResult {
  const fail = (line: number, msg: string): ParseResult => ({ ok: false, prog: null, line, msg: `Строка ${line}: ${msg}` });
  const words = wordsOf(lang);
  const keywords = new Set(words.map((w) => w.replace(/ё/g, "е")));
  const lines = src.split("\n");
  const main: Op[] = [];
  const fns: Record<string, Fn> = Object.create(null);
  const calls: { op: Extract<Op, { k: "call" }>; raw: string; args: string; line: number }[] = [];
  const stack: Frame[] = [{ kind: "main", ops: main, line: 0 }];
  const used = new Set<string>();
  const labels: Record<string, string> = Object.create(null);
  const known = new Set<string>(); // names of variables and of numbers given to a command
  const uses: { name: string; line: number }[] = [];
  let count = 0;
  let line = 0;
  const use = (name: string) => void uses.push({ name, line });
  const expr = (s: string) => parseExpr(s, use);
  /** A new name: a variable or a number given to a command. */
  const declare = (name: string, raw: string) => {
    if (keywords.has(name)) throw new Mistake(`«${raw}» — уже слово станции. Придумай другое имя.`);
    known.add(name);
    labels[name] = raw.toLowerCase();
  };
  const positive = (n: number, bad: string) => {
    if (n < 1 || n > MAX_N) throw new Mistake(bad);
    return { k: "num", v: n } as Expr;
  };

  try {
    for (let i = 0; i < lines.length; i++) {
      line = i + 1;
      const t = normalize(lines[i]);
      if (!t || t.startsWith("#") || t.startsWith("//")) continue;
      const top = stack[stack.length - 1];
      const rawWords = lines[i].trim().split(/\s+/);
      let m: RegExpMatchArray | null;

      if (t === "конец") {
        if (stack.length === 1) return fail(line, "лишнее слово «конец» — нечего закрывать.");
        const done = stack.pop()!;
        if (!done.ops.length) return fail(done.line, `внутри «${done.hasElse ? "иначе" : BLOCK_WORD[done.kind]}» пусто — напиши команды до слова «конец».`);
        done.close?.();
        continue;
      }
      if (lang >= 3 && /^иначе(\s|$)/.test(t)) {
        if (top.kind !== "if" || top.hasElse) return fail(line, "слово «иначе» пишут только внутри «если», один раз.");
        if (t !== "иначе") return fail(line, "после «иначе» ничего не пиши — команды начинаются с новой строки.");
        if (!top.ops.length) return fail(top.line, "внутри «если» пусто — напиши команды до слова «иначе».");
        top.ops = top.toElse!();
        top.hasElse = true;
        used.add("иначе");
        continue;
      }

      count++;
      if (lang >= 4 && (m = t.match(/^вперед\s+(?!\d+(?:\s*(?:раз|раза|шаг|шага|шагов|клетки|клетку|клеток))?$)(.+)$/))) top.ops.push({ k: "move", n: expr(m[1]), line });
      else if ((m = t.match(/^вперед(?:\s*(\d+))?(?:\s*(?:раз|раза|шаг|шага|шагов|клетки|клетку|клеток))?$/)))
        top.ops.push({ k: "move", n: positive(m[1] ? Number(m[1]) : 1, `столько шагов не получится — пиши число от 1 до ${MAX_N}.`), line });
      else if (t === "налево") top.ops.push({ k: "left", line });
      else if (t === "направо") top.ops.push({ k: "right", line });
      else if (t === "свети") top.ops.push({ k: "light", line });
      else if (t === "возьми") top.ops.push({ k: "take", line });
      else if (t === "положи") top.ops.push({ k: "put", line });
      else if (lang >= 3 && t === "разбей") top.ops.push({ k: "smash", line });
      else if ((m = t.match(/^повтори(?:\s*(\d+))?(?:\s*(?:раз|раза))?$/)) || (lang >= 4 && /^повтори\s/.test(t))) {
        if (m && !m[1]) return fail(line, "сколько раз повторить? Напиши число, например: повтори 4");
        const n = m ? positive(Number(m[1]), `повторять можно от 1 до ${MAX_N} раз.`) : expr(t.replace(/^повтори\s+/, "").replace(/\s+раза?$/, ""));
        used.add("повтори");
        const op: Op = { k: "repeat", n, body: [], line };
        top.ops.push(op);
        stack.push({ kind: "repeat", ops: op.body, line });
      } else if (lang >= 3 && (m = t.match(/^(если|пока)(?:\s+(.+))?$/))) {
        const word = m[1];
        const cond = parseCond((m[2] ?? "").replace(/\s+(то|делай)$/, ""), word, lang, use);
        used.add(word);
        if (word === "если") {
          const op: Extract<Op, { k: "if" }> = { k: "if", cond, then: [], else: [], line };
          top.ops.push(op);
          stack.push({ kind: "if", ops: op.then, line, toElse: () => op.else });
        } else {
          const op: Extract<Op, { k: "while" }> = { k: "while", cond, body: [], line };
          top.ops.push(op);
          stack.push({ kind: "while", ops: op.body, line });
        }
      } else if ((m = t.match(/^команда(?:\s+(.+))?$/))) {
        const all = m[1]?.trim();
        if (!all) return fail(line, "придумай команде имя, например: команда шаг");
        const [name, ...params] = lang >= 4 ? all.split(/[\s,]+/) : [all];
        if (!IS_NAME.test(name)) return fail(line, "имя команды — одно слово из букв, без пробелов. Например: команда шаг");
        if (keywords.has(name)) return fail(line, `«${rawWords[1]}» — уже слово станции. Придумай другое имя.`);
        if (stack.length > 1) return fail(line, "новую команду можно создать только снаружи, не внутри другого блока.");
        if (fns[name]) return fail(line, `команда «${name}» уже есть.`);
        for (const [pi, p] of params.entries()) {
          if (!IS_NAME.test(p)) return fail(line, `«${p}» не подходит: после имени команды пиши имя для числа. Например: команда луч длина`);
          declare(p, (rawWords[pi + 2] ?? p).replace(/[,:.;]+$/, ""));
        }
        used.add("команда");
        const body: Op[] = [];
        fns[name] = { params, body };
        stack.push({ kind: "fn", ops: body, line });
      } else if (lang >= 4 && (m = t.match(/^пусть(?:\s+(.*))?$/))) {
        const d = (m[1] ?? "").match(new RegExp(`^(${NAME})\\s*=\\s*(.+)$`));
        if (!d) return fail(line, "пиши так: пусть шаги = 3");
        const value = expr(d[2]);
        declare(d[1], lines[i].trim().replace(/^\S+\s+/, "").split("=")[0].trim());
        used.add("пусть");
        top.ops.push({ k: "let", name: d[1], value, line });
      } else if (lang >= 4 && (m = t.match(new RegExp(`^(${NAME})\\s*([+-]?)=\\s*(.*)$`)))) {
        const [, name, plus, right] = m;
        if (keywords.has(name)) return fail(line, `«${rawWords[0]}» — слово станции, в нём нельзя хранить число.`);
        use(name);
        const value = expr(right);
        top.ops.push({ k: "set", name, value: plus ? { k: "bin", op: plus as "+" | "-", a: { k: "var", name }, b: value } : value, line });
      } else if (lang >= 4 && (m = t.match(/^скажи(?:\s+(.+))?$/))) {
        if (!m[1]) return fail(line, "что сказать? Напиши число или имя, например: скажи счёт");
        used.add("скажи");
        top.ops.push({ k: "say", value: expr(m[1]), line });
      } else if ((m = t.match(new RegExp(`^(${NAME})$`))) || (lang >= 4 && (m = t.match(new RegExp(`^(${NAME})\\s+(.+)$`))) && !keywords.has(m[1]))) {
        const op: Extract<Op, { k: "call" }> = { k: "call", name: m![1], args: [], line };
        top.ops.push(op);
        calls.push({ op, raw: rawWords[0].replace(/[:.;]+$/, ""), args: m![2] ?? "", line });
      } else {
        const first = t.split(" ")[0];
        if (keywords.has(first) || first in fns) return fail(line, `«${lines[i].trim()}» — на одной строке пиши только одну команду.`);
        return fail(line, `не понимаю «${lines[i].trim()}».${guess(first, [...words, ...Object.keys(fns)])}`);
      }
    }

    if (stack.length > 1) {
      const open = stack[stack.length - 1];
      return fail(open.line, `не хватает слова «конец» для «${BLOCK_WORD[open.kind]}».`);
    }
    for (const c of calls) {
      line = c.line;
      const fn = fns[c.op.name];
      if (!fn) {
        if (known.has(c.op.name)) return fail(line, `«${c.raw}» — это имя числа, а не команда. Чтобы изменить число, пиши: ${c.raw} = …`);
        return fail(line, `не знаю слово «${c.raw}».${guess(c.op.name, [...words, ...Object.keys(fns)])}`);
      }
      const args = !c.args ? [] : fn.params.length === 1 ? [c.args] : c.args.includes(",") ? c.args.split(",") : c.args.split(" ");
      if (args.length !== fn.params.length) {
        if (!fn.params.length) return fail(line, `команде «${c.raw}» не нужно число.`);
        return fail(line, `команде «${c.raw}» нужно ${fn.params.length === 1 ? "число" : `чисел: ${fn.params.length}`}. Например: ${c.raw} ${fn.params.map((_, k) => k + 2).join(" ")}`);
      }
      c.op.args = args.map((a) => expr(a.trim()));
    }
    for (const u of uses) if (!known.has(u.name)) return fail(u.line, `не знаю имя «${u.name}».${guess(u.name, [...known].map((n) => labels[n])) || ` Сначала создай его: пусть ${u.name} = 0`}`);
  } catch (e) {
    if (e instanceof Mistake) return fail(line, e.msg);
    throw e;
  }
  if (!main.length) return { ok: false, prog: null, line: 0, msg: Object.keys(fns).length ? "Команду ты создал, а вызвать забыл: напиши её имя ниже слова «конец»." : "Напиши хотя бы одну команду." };
  return { ok: true, prog: { main, fns, count, used: [...used], labels }, line: 0, msg: "" };
}

// ── the robot ──

export type Grid = { cells: Cell[][]; w: number; h: number };
export const parseGrid = (rows: string[]): Grid => ({ cells: rows.map((r) => [...r]), w: Math.max(...rows.map((r) => r.length)), h: rows.length });
export const key = (x: number, y: number) => `${x},${y}`;
export type Start = { x: number; y: number; dir: Dir };

export type State = {
  x: number;
  y: number;
  dir: Dir;
  lit: string[];
  carry: boolean;
  /** Batteries lying on the floor (sockets with a battery are in `filled`). */
  bats: string[];
  filled: string[];
  /** Crystals and stones still on the map. */
  crystals: string[];
  stones: string[];
  /** What the computer has heard. */
  said: number | null;
  /** Numbers the program remembers now, with names as the child wrote them. */
  vars: { name: string; value: number }[];
  /** The question the program has just asked: «стена? — да». */
  ask?: { text: string; yes: boolean };
  line: number | null;
  event?: "bump" | "oops" | "light" | "take" | "put" | "smash" | "say" | "win";
};

export type Outcome = "win" | "bump" | "oops" | "short" | "endless";
export type RunResult = { frames: State[]; outcome: Outcome; msg: string; line?: number };

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const MAX_STEPS = 1500;
const ENDLESS_SHOWN = 40; // an endless program is stopped soon: nobody has to watch it for minutes

function cellsOf(grid: Grid, c: Cell) {
  const out: string[] = [];
  grid.cells.forEach((row, y) => row.forEach((v, x) => v === c && out.push(key(x, y))));
  return out;
}

export function initial(grid: Grid, start: Start): State {
  return { x: start.x, y: start.y, dir: start.dir, lit: [], carry: false, bats: cellsOf(grid, "b"), filled: [], crystals: cellsOf(grid, "c"), stones: cellsOf(grid, "k"), said: null, vars: [], line: null };
}

/** say — the number the computer T waits for. */
export function run(grid: Grid, start: Start, prog: Parsed, say?: number): RunResult {
  let s = initial(grid, start);
  const frames: State[] = [s];
  const at = (x: number, y: number): Cell => (x < 0 || y < 0 || y >= grid.h || x >= grid.w ? "#" : (grid.cells[y][x] ?? "#"));
  class Stop {
    outcome: Outcome;
    msg: string;
    line?: number;
    constructor(outcome: Outcome, msg: string, line?: number) {
      this.outcome = outcome;
      this.msg = msg;
      this.line = line;
    }
  }
  const endless = (msg: string) => new Stop("endless", msg);
  const push = (next: Partial<State>, line: number) => {
    if (frames.length > MAX_STEPS) throw endless("Программа работает слишком долго и не останавливается. Проверь «пока» и свои команды.");
    s = { ...s, event: undefined, ask: undefined, ...next, line };
    frames.push(s);
  };
  const oops = (line: number, msg: string) => {
    push({ event: "oops" }, line);
    return new Stop("oops", `Строка ${line}: ${msg}`, line);
  };

  // numbers: the common ones and those of the command that works now
  const globals = new Map<string, number>();
  type Scope = Map<string, number> | null;
  const shown = (local: Scope) => [...globals, ...(local ?? [])].map(([n, value]) => ({ name: prog.labels[n] ?? n, value }));
  const val = (e: Expr, local: Scope, line: number): number => {
    switch (e.k) {
      case "num":
        return e.v;
      case "plate": {
        const c = at(s.x, s.y);
        if (!/^[1-9]$/.test(c)) throw oops(line, "«число» читает табличку под Пикселем, а тут её нет.");
        return Number(c);
      }
      case "var": {
        const v = local?.get(e.name) ?? globals.get(e.name);
        if (v === undefined) throw oops(line, `в «${prog.labels[e.name]}» ещё нет числа. Сначала: пусть ${prog.labels[e.name]} = …`);
        return v;
      }
      case "bin": {
        const a = val(e.a, local, line);
        const b = val(e.b, local, line);
        const r = e.op === "+" ? a + b : e.op === "-" ? a - b : a * b;
        if (Math.abs(r) > 99999) throw oops(line, "число получилось слишком большим!");
        return r;
      }
    }
  };
  const times = (e: Expr, local: Scope, line: number, what: string) => {
    const n = val(e, local, line);
    if (n < 0 || n > 99) throw oops(line, `${what} ${n} не получится.`);
    return n;
  };
  const check = (c: Cond, local: Scope, line: number): boolean => {
    let yes: boolean;
    if (c.k === "cmp") {
      const a = val(c.a, local, line);
      const b = val(c.b, local, line);
      yes = c.op === ">" ? a > b : c.op === "<" ? a < b : c.op === "=" ? a === b : c.op === ">=" ? a >= b : c.op === "<=" ? a <= b : a !== b;
    } else {
      const k = key(s.x, s.y);
      const here = at(s.x, s.y);
      const is =
        c.what === "wall"
          ? at(s.x + DX[s.dir], s.y + DY[s.dir]) === "#"
          : c.what === "exit"
            ? here === "E"
            : c.what === "crystal"
              ? s.crystals.includes(k)
              : c.what === "stone"
                ? s.stones.includes(k)
                : c.what === "battery"
                  ? s.bats.includes(k)
                  : here === "o";
      yes = is !== c.not;
    }
    push({ ask: { text: c.text, yes } }, line);
    return yes;
  };

  const exec = (ops: Op[], depth: number, local: Scope) => {
    if (depth > 30) throw endless("Команда вызывает сама себя без конца.");
    for (const op of ops) {
      const k = key(s.x, s.y);
      switch (op.k) {
        case "move": {
          const n = times(op.n, local, op.line, "вперёд");
          for (let i = 0; i < n; i++) {
            const nx = s.x + DX[s.dir];
            const ny = s.y + DY[s.dir];
            if (at(nx, ny) === "#") {
              push({ event: "bump" }, op.line);
              throw new Stop("bump", `Строка ${op.line}: впереди стена — Пиксель врезался!`, op.line);
            }
            push({ x: nx, y: ny }, op.line);
          }
          break;
        }
        case "left":
          push({ dir: ((s.dir + 3) % 4) as Dir }, op.line);
          break;
        case "right":
          push({ dir: ((s.dir + 1) % 4) as Dir }, op.line);
          break;
        case "light":
          if (at(s.x, s.y) !== "o") throw oops(op.line, "тут нет лампы. Свети, только когда стоишь на лампе 💡");
          push({ lit: s.lit.includes(k) ? s.lit : [...s.lit, k], event: "light" }, op.line);
          break;
        case "take":
          if (s.crystals.includes(k)) {
            push({ crystals: s.crystals.filter((c) => c !== k), event: "take" }, op.line);
            break;
          }
          if (s.stones.includes(k)) throw oops(op.line, "это камень 🪨 — его не берут, а разбивают.");
          if (s.carry) throw oops(op.line, "руки уже заняты — сначала положи батарейку.");
          if (!s.bats.includes(k)) throw oops(op.line, cellsOf(grid, "b").length ? "тут нет батарейки 🔋" : "тут нечего брать.");
          push({ carry: true, bats: s.bats.filter((b) => b !== k), event: "take" }, op.line);
          break;
        case "smash":
          if (s.crystals.includes(k)) throw oops(op.line, "осторожно, это кристалл 💎! Его нужно взять, а не разбить.");
          if (!s.stones.includes(k)) throw oops(op.line, "тут нет камня 🪨");
          push({ stones: s.stones.filter((c) => c !== k), event: "smash" }, op.line);
          break;
        case "put":
          if (!s.carry) throw oops(op.line, "в руках ничего нет — сначала возьми батарейку.");
          if (s.bats.includes(k) || s.filled.includes(k)) throw oops(op.line, "тут уже лежит батарейка.");
          push(at(s.x, s.y) === "x" ? { carry: false, filled: [...s.filled, k], event: "put" } : { carry: false, bats: [...s.bats, k], event: "put" }, op.line);
          break;
        case "say": {
          const n = val(op.value, local, op.line);
          if (at(s.x, s.y) !== "T") throw oops(op.line, "тут некому говорить. Встань на компьютер 🖥️");
          if (say !== undefined && n !== say) {
            push({ said: n, event: "oops" }, op.line);
            throw new Stop("oops", `Строка ${op.line}: ты сказал ${n}, а компьютер ждал другое число.`, op.line);
          }
          push({ said: n, event: "say" }, op.line);
          break;
        }
        case "let":
        case "set": {
          const v = val(op.value, local, op.line);
          const target = op.k === "let" ? (local ?? globals) : local?.has(op.name) ? local : globals;
          if (op.k === "set" && !target.has(op.name)) throw oops(op.line, `в «${prog.labels[op.name]}» ещё нет числа. Сначала: пусть ${prog.labels[op.name]} = …`);
          target.set(op.name, v);
          push({ vars: shown(local) }, op.line);
          break;
        }
        case "if":
          exec(check(op.cond, local, op.line) ? op.then : op.else, depth, local);
          break;
        case "while":
          while (check(op.cond, local, op.line)) exec(op.body, depth, local);
          break;
        case "repeat": {
          const n = times(op.n, local, op.line, "повторить");
          for (let i = 0; i < n; i++) exec(op.body, depth, local);
          break;
        }
        case "call": {
          const fn = prog.fns[op.name];
          const inner: Scope = new Map(fn.params.map((p, i) => [p, val(op.args[i], local, op.line)]));
          if (fn.params.length) push({ vars: shown(inner) }, op.line);
          exec(fn.body, depth + 1, inner);
          if (inner.size) s = { ...s, vars: shown(local) };
          break;
        }
      }
    }
  };

  try {
    exec(prog.main, 0, null);
  } catch (e) {
    if (!(e instanceof Stop)) throw e;
    return { frames: e.outcome === "endless" ? frames.slice(0, ENDLESS_SHOWN) : frames, outcome: e.outcome, msg: e.msg, line: e.line };
  }

  const dark = cellsOf(grid, "o").filter((l) => !s.lit.includes(l)).length;
  const empty = cellsOf(grid, "x").filter((l) => !s.filled.includes(l)).length;
  const many = (n: number, one: string, few: string, lots: string) => `${n} ${n % 10 === 1 && n !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n < 12 || n > 14) ? few : lots}`;
  const left = [
    dark ? `не горят ещё ${many(dark, "лампа", "лампы", "ламп")}` : "",
    empty ? `${empty === 1 ? "одна розетка" : `${empty} розетки`} без батарейки` : "",
    s.crystals.length ? `не собраны ${many(s.crystals.length, "кристалл", "кристалла", "кристаллов")}` : "",
    s.stones.length ? `не разбиты ${many(s.stones.length, "камень", "камня", "камней")}` : "",
    cellsOf(grid, "T").length && s.said === null ? "компьютер ещё ждёт число" : "",
    cellsOf(grid, "E").length && at(s.x, s.y) !== "E" ? "Пиксель не дошёл до выхода" : "",
  ].filter(Boolean);
  if (left.length) return { frames, outcome: "short", msg: `Программа закончилась, но ${left.join(", а ")}. Допиши команды!` };
  frames.push({ ...s, event: "win", ask: undefined, line: null });
  return { frames, outcome: "win", msg: "Ура! Всё получилось!" };
}
