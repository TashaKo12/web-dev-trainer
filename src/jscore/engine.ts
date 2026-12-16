import type { RunResult } from "../python/interpreter";

// Runs a student's JavaScript for the course «JavaScript: синтаксис»: no page, only console.log and prompt().
// The program works in a separate worker, so it cannot touch the site and an endless loop is simply stopped.
// The same text of the engine runs our own sample solutions right here (they are trusted and always end).

const ENGINE = String.raw`
const isName = (k) => /^[A-Za-z_$][\w$]*$/.test(k);
const quote = (s) => {
  const q = !s.includes("'") ? "'" : !s.includes('"') ? '"' : !s.includes("${"`"}") ? "${"`"}" : "'";
  return q + s.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/\t/g, "\\t").replace(q === "'" ? /'/g : /$^/g, "\\'") + q;
};
/** A value the way Node.js prints it. */
function inspect(v, level, seen) {
  if (typeof v === "string") return quote(v);
  if (Object.is(v, -0)) return "-0";
  if (typeof v === "bigint") return v + "n";
  if (typeof v === "symbol") return v.toString();
  if (typeof v === "function") return /^class\b/.test(Function.prototype.toString.call(v)) ? "[class " + (v.name || "(anonymous)") + "]" : v.name ? "[Function: " + v.name + "]" : "[Function (anonymous)]";
  if (v === null || typeof v !== "object") return String(v);
  if (v instanceof Date) return isNaN(v) ? "Invalid Date" : v.toISOString();
  if (v instanceof Error) return v.name + ": " + v.message;
  if (seen.includes(v)) return "[Circular *1]";
  if (level > 2) return Array.isArray(v) ? "[Array]" : "[Object]";
  const next = (x) => inspect(x, level + 1, [...seen, v]);
  const wrap = (a, items, b) => (items.length ? a + " " + items.join(", ") + " " + b : a + b);
  if (Array.isArray(v)) {
    const items = [];
    for (let i = 0; i < Math.min(v.length, 100); i++) {
      if (i in v) items.push(next(v[i]));
      else {
        let n = 1;
        while (i + 1 < v.length && !(i + 1 in v)) { n++; i++; }
        items.push("<" + n + " empty item" + (n > 1 ? "s" : "") + ">");
      }
    }
    if (v.length > 100) items.push("... " + (v.length - 100) + " more items");
    return wrap("[", items, "]");
  }
  if (v instanceof Set) return "Set(" + v.size + ") " + wrap("{", [...v].map(next), "}");
  if (v instanceof Map) return "Map(" + v.size + ") " + wrap("{", [...v].map((p) => next(p[0]) + " => " + next(p[1])), "}");
  const name = Object.getPrototypeOf(v) && v.constructor && v.constructor !== Object ? v.constructor.name + " " : "";
  return name + wrap("{", Object.keys(v).map((k) => (isName(k) ? k : quote(k)) + ": " + next(v[k])), "}");
}

const pad = (n, w) => String(n).padStart(w, "0");
/** Small copies of packages from npm: only what the lessons use. */
const PACKAGES = {
  "is-odd": () => (n) => {
    if (!Number.isInteger(Number(n))) throw new Error("expected an integer");
    return Math.abs(Number(n)) % 2 === 1;
  },
  lodash: () => ({
    sum: (a) => a.reduce((x, y) => x + y, 0),
    mean: (a) => a.reduce((x, y) => x + y, 0) / a.length,
    uniq: (a) => [...new Set(a)],
    chunk: (a, n = 1) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n)),
    capitalize: (s) => String(s).charAt(0).toUpperCase() + String(s).slice(1).toLowerCase(),
    countBy: (a) => a.reduce((o, x) => ((o[x] = (o[x] || 0) + 1), o), {}),
    sample: (a) => a[Math.floor(Math.random() * a.length)],
    shuffle: (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]),
    range: (a, b) => (b === undefined ? [...Array(a).keys()] : Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i)),
  }),
  dayjs: () => {
    const DAY = 86400000;
    const make = (t) => ({
      format: (f = "YYYY-MM-DD") => {
        const d = new Date(t);
        const map = { YYYY: d.getUTCFullYear(), MM: pad(d.getUTCMonth() + 1, 2), DD: pad(d.getUTCDate(), 2), M: d.getUTCMonth() + 1, D: d.getUTCDate() };
        return f.replace(/YYYY|MM|DD|M|D/g, (x) => map[x]);
      },
      add: (n, unit) => make(move(t, n, unit)),
      subtract: (n, unit) => make(move(t, -n, unit)),
      diff: (other, unit) => Math.trunc((t - other.valueOf()) / (unit === "day" ? DAY : 1)),
      day: () => new Date(t).getUTCDay(),
      month: () => new Date(t).getUTCMonth(),
      year: () => new Date(t).getUTCFullYear(),
      valueOf: () => t,
    });
    const move = (t, n, unit = "day") => {
      const d = new Date(t);
      if (/^month/.test(unit)) d.setUTCMonth(d.getUTCMonth() + n);
      else if (/^year/.test(unit)) d.setUTCFullYear(d.getUTCFullYear() + n);
      else return t + n * DAY * (/^week/.test(unit) ? 7 : 1);
      return d.getTime();
    };
    return (s) => {
      if (s !== undefined) return make(Date.parse(s + "T00:00:00Z"));
      const d = new Date();
      return make(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    };
  },
};

/** import x from "pkg" → const x = require("pkg"): a worker cannot load modules by name. */
const imports = (code) =>
  code.replace(/^([ \t]*)import\s+(?:(\*\s+as\s+)?([\w$]+)|(\{[^}]*\}))\s+from\s+(["'][^"']+["']);?/gm, (_m, sp, _star, name, names, mod) =>
    sp + "const " + (name || names.replace(/([\w$]+)\s+as\s+([\w$]+)/g, "$1: $2")) + " = require(" + mod + ");");

function exec(code, inputs, packages) {
  const events = [];
  const prompts = [];
  let printed = "";
  let next = 0;
  const WAIT = {};
  const out = (...a) => {
    const text = a.map((x) => (typeof x === "string" ? x : inspect(x, 0, []))).join(" ") + "\n";
    if (printed.length + text.length > 20000) throw Object.assign(new Error("слишком много текста в консоли"), { name: "OutputLimit" });
    printed += text;
    events.push({ k: "out", text });
  };
  const prompt = (q) => {
    const text = q === undefined ? "" : String(q);
    prompts.push(text);
    events.push({ k: "prompt", text: text && !/\s$/.test(text) ? text + " " : text });
    if (next >= inputs.length) throw WAIT;
    events.push({ k: "answer", text: inputs[next] });
    return inputs[next++];
  };
  const load = (name) => {
    if (!Object.hasOwn(PACKAGES, name) || !packages.includes(name)) throw Object.assign(new Error("Cannot find package '" + name + "'"), { name: "ModuleNotFound", pkg: name });
    return PACKAGES[name]();
  };
  const result = (more) => ({ output: "", printed, events, prompts, waiting: false, ...more });
  try {
    new Function("console", "prompt", "require", '"use strict";\n' + imports(code))({ log: out, info: out, warn: out, error: out }, prompt, load);
  } catch (err) {
    if (err === WAIT) return result({ waiting: true });
    const e = err instanceof Error || (err && err.message) ? err : new Error(String(err));
    return result({ error: { type: e.name || "Error", message: String(e.message) } });
  }
  return result({});
}
`;

type Raw = Omit<RunResult, "error"> & { error?: { type: string; message: string } };
type Exec = (code: string, inputs: string[], packages: string[]) => Raw;

/** Names of npm packages the lessons can "install", with a version to show. */
export const NPM: Record<string, string> = { "is-odd": "3.0.1", lodash: "4.17.21", dayjs: "1.11.13" };

/** A Russian explanation of the most common mistakes. */
export function jsHint(type: string, message: string): string {
  let m: RegExpExecArray | null;
  if (type === "Timeout") return "Цикл, похоже, никогда не заканчивается. Проверь, что условие когда-нибудь станет ложным.";
  if (type === "OutputLimit") return "Программа печатает слишком много. Если это цикл, проверь, что он заканчивается.";
  if (type === "ModuleNotFound") {
    const name = /'(.+)'/.exec(message)?.[1] ?? "";
    return NPM[name] ? `Пакет ${name} сначала устанавливают. Набери в командной строке: npm install ${name}` : `Пакета «${name}» в тренажёре нет. Есть: ${Object.keys(NPM).join(", ")}.`;
  }
  if (type === "ReferenceError") {
    if (/before initialization/.test(message)) return "Переменную используют раньше, чем её создали через let или const. Перенеси строку с let выше.";
    if ((m = /^(\S+) is not defined/.exec(message))) {
      if (m[1] === "document" || m[1] === "window" || m[1] === "alert") return "В этом курсе нет веб-страницы, поэтому document и alert не работают. Печатай через console.log, спрашивай через prompt.";
      if (/^(Console|Prompt|print|Let|Const)$/.test(m[1])) return "Проверь команду: console.log и prompt пишут маленькими буквами. А print — это из Python.";
      return `JavaScript не знает имени «${m[1]}». Если это переменная — создай её: let ${m[1]} = … Если текст — возьми его в кавычки. Большие и маленькие буквы различаются.`;
    }
  }
  if (type === "TypeError") {
    if (/Assignment to constant/.test(message)) return "Переменную const нельзя менять. Если значение будет меняться, создай её через let.";
    if ((m = /^(.+) is not a function/.exec(message))) return `«${m[1]}» — не функция, вызвать её скобками нельзя. Проверь имя: большие и маленькие буквы различаются.`;
    if (/of (undefined|null)/.test(message)) return "Слева от точки или скобки оказалось undefined, то есть «ничего». Проверь номер элемента или имя свойства.";
    if (/is not iterable/.test(message)) return "for…of перебирает массивы и строки. Для объекта возьми Object.keys или Object.entries.";
  }
  if (type === "SyntaxError") {
    if (/Invalid or unexpected token/.test(message)) return "Скорее всего, не закрыта кавычка. Текст должен быть в одинаковых кавычках с двух сторон.";
    if (/missing \) after argument/.test(message)) return "Не хватает закрывающей скобки ) или запятой между значениями.";
    if (/Unexpected end of input/.test(message)) return "Код закончился раньше времени: не хватает закрывающей скобки } или ).";
    if (/has already been declared/.test(message)) return "Такая переменная уже есть. Второй раз let не пиши: просто присвой новое значение.";
    if (/Missing initializer in const/.test(message)) return "const сразу получает значение: const pi = 3.14;";
    if (/Unexpected token '?=/.test(message) || /Invalid left-hand side/.test(message)) return "Чтобы сравнить, пиши ===. Один знак = записывает значение в переменную.";
    if (/Unexpected identifier|Unexpected string|Unexpected number/.test(message)) return "Между значениями пропущена запятая, знак + или скобка.";
    return "Проверь пары скобок () и {}, кавычки и запятые.";
  }
  if (type === "RangeError") return "Число не подходит: например, у массива не может быть такой длины, или функция вызывает сама себя без конца.";
  return "Прочитай сообщение: в нём написано, что пошло не так.";
}

const finish = (r: Raw): RunResult => ({
  ...r,
  output: r.events.filter((e) => e.k !== "answer").map((e) => e.text).join(""),
  error: r.error && { ...r.error, line: 0, source: "", hint: jsHint(r.error.type, r.error.message) },
});

let here: Exec | null = null;
/** Our own code (examples and sample solutions): runs at once, without a worker. */
export function runSample(code: string, inputs: string[] = [], packages: string[] = []): RunResult {
  here ??= new Function(`${ENGINE}\nreturn exec;`)() as Exec;
  return finish(here(code, inputs, packages));
}

let url: string | null = null;
export function runJs(code: string, inputs: string[] = [], packages: string[] = []): Promise<RunResult> {
  url ??= URL.createObjectURL(new Blob([`${ENGINE}\nself.onmessage = (e) => self.postMessage(exec(...e.data));`], { type: "text/javascript" }));
  const worker = new Worker(url);
  return new Promise((resolve) => {
    const done = (r: Raw) => {
      window.clearTimeout(timer);
      worker.terminate();
      resolve(finish(r));
    };
    const fail = (type: string, message: string) => done({ output: "", printed: "", events: [], prompts: [], waiting: false, error: { type, message } });
    const timer = window.setTimeout(() => fail("Timeout", "программа работала дольше 2 секунд и была остановлена"), 2000);
    worker.onmessage = (e: MessageEvent<Raw>) => done(e.data);
    worker.onerror = (e) => fail("Error", e.message || "программа не запустилась");
    worker.postMessage([code, inputs, packages]);
  });
}
