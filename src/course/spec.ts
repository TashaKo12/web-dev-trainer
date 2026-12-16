import type { TrainerId } from "../lib/progress";
import { runPython, sameOutput, type RunResult } from "../python/interpreter";
import { runSample } from "../jscore/engine";

// A topic written as plain data, the same way for Python and for JavaScript. What a task must print is not written
// by hand: it is what the sample solution prints, so a task and its solution never disagree.

export type Lang = "py" | "js";

type Task = {
  /** The sample solution. */
  sol: string;
  /** Answers for input() / prompt(): the program is checked with each set. Nothing — one run without questions. */
  tests?: string[][];
  /** For programs with chance: what the output looks like, and how to say it in words. */
  like?: [RegExp, string];
  /** The code must contain all of these… */
  need?: RegExp[];
  /** …and none of this. Both look at the code without comments and without texts in quotes. */
  ban?: RegExp;
  /** The condition in words. */
  rule?: string;
  start?: string;
};
/** Texts may hold code between `backticks`. */
export type MissionSpec = Task & { title: string; body: string; hint: string };
export type LevelSpec = Task & { badge: string; prompt: string; note: string };
export type TopicSpec = {
  id: TrainerId;
  /** Packages the student installs in this topic. */
  packages?: string[];
  theory: { title: string; about: string; parts: { title: string; text: string; ex: (string | [code: string, note: string])[] }[] };
  game: { title: string; about: string; finish: string; missions: MissionSpec[] };
  levels: LevelSpec[];
  cards: [text: string, answer: boolean, explain: string][];
};

export const sample = (lang: Lang, code: string, inputs: string[], packages: string[] = []): RunResult =>
  lang === "js" ? runSample(code, inputs, packages) : runPython(code, inputs, packages);

export type Check = { inputs: string[]; expected: string; like?: RegExp };

/** What the program is checked with and what it must print. */
export function checksOf(lang: Lang, t: Task, packages: string[] = []): Check[] {
  return (t.tests ?? [[]]).map((inputs) => ({
    inputs,
    expected: t.like ? t.like[1] : sample(lang, t.sol, inputs, packages).printed.replace(/\n+$/, ""),
    like: t.like?.[0],
  }));
}

export const fits = (r: RunResult, c: Check) => !r.error && !r.waiting && (c.like ? c.like.test(r.printed.trim()) : sameOutput(r.printed, c.expected));

/** The code without comments and texts; in `…${x}…` and f"…{x}…" the expressions stay. */
export function bare(lang: Lang, code: string): string {
  if (lang === "js")
    return code
      .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
      .replace(/`(?:\\.|[^`\\])*`/g, (s) => "``" + (s.match(/\$\{[^}]*\}/g) ?? []).join(" "))
      .replace(/\/\/.*$/gm, "")
      .replace(/\/\*[\s\S]*?\*\//g, "");
  return code
    .replace(/\bf(["'])((?:\\.|(?!\1)[^\\\n])*)\1/g, (_s, _q, body: string) => 'f""' + (body.match(/\{[^}]*\}/g) ?? []).join(" "))
    .replace(/(["'])(?:\\.|(?!\1)[^\\\n])*\1/g, '""')
    .replace(/#.*$/gm, "");
}

export function ruleOk(lang: Lang, t: Task, code: string): boolean {
  const text = bare(lang, code);
  return (t.need ?? []).every((r) => r.test(text)) && !(t.ban && t.ban.test(text));
}

/** A program with chance is run many times: one lucky run is not enough. */
export const TRIES = 12;
