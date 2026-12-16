import { BAYS } from "../quest/data";
import { STATIONS } from "../beacon/data";
import { ISLANDS } from "../logic/data";
import { KEYS_LEVELS } from "../keys/data";
import { CHAPTERS } from "../spark/data";
import type { Activity, Getter } from "./reports";
import { TIME_KEY } from "./timeTracker";
import type { CourseId } from "./courses";

// Progress in the games of the first stage: they keep stars for levels, not answers to tasks,
// so they have their own report (for the student's page and for the teacher).

type Part = { name: string; emoji: string; levels: { id: string; title: string }[] };
type Game = { id: string; course: CourseId; title: string; emoji: string; path: string; storageKey: string; parts: Part[] };

export const GAMES: Game[] = [
  {
    id: "quest", course: "quest", title: "Тайна станции", emoji: "🛰️", path: "/quest", storageKey: "wdt:quest",
    parts: BAYS.map((b) => ({ name: b.name, emoji: b.emoji, levels: b.levels })),
  },
  ...STATIONS.map((s): Game => ({
    id: s.id, course: "quest", title: s.title, emoji: s.emoji, path: `/${s.id}`, storageKey: s.storageKey,
    parts: s.decks.map((d) => ({ name: d.name, emoji: d.emoji, levels: d.levels })),
  })),
  {
    id: "logic", course: "logic", title: "Остров загадок", emoji: "🏝️", path: "/logic", storageKey: "wdt:logic",
    parts: ISLANDS.map((i) => ({ name: i.name, emoji: i.emoji, levels: i.puzzles.map((p) => ({ id: p.id, title: p.q })) })),
  },
  {
    id: "keys", course: "keys", title: "Клавиатура Пикселя", emoji: "⌨️", path: "/keys", storageKey: "wdt:keys",
    parts: [{ name: "Уровни", emoji: "⌨️", levels: KEYS_LEVELS }],
  },
  {
    id: "spark", course: "spark", title: "Искра: почини робота", emoji: "⚡", path: "/spark", storageKey: "wdt:spark",
    parts: CHAPTERS.map((c) => ({ name: c.name, emoji: c.emoji, levels: c.levels })),
  },
];

export const gameTimeKey = (id: string) => `game:${id}`;
/** The time is counted for the whole game, whichever page of it is open. */
export const gameTimeOfPath = (path: string) => {
  const g = GAMES.find((x) => path === x.path || path.startsWith(`${x.path}/`));
  return g ? gameTimeKey(g.id) : null;
};

export type LevelReport = { id: string; title: string; stars: number; at: string | null };
export type GameReport = {
  game: Game;
  parts: { name: string; emoji: string; levels: LevelReport[]; passed: number }[];
  passed: number;
  total: number;
  stars: number;
  time: number;
  lastAt: string | null;
};

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
function read(raw: string | null) {
  try {
    return obj(raw ? JSON.parse(raw) : null);
  } catch {
    return {};
  }
}

export function readGames(get: Getter): GameReport[] {
  const times = read(get(TIME_KEY));
  return GAMES.map((game) => {
    const save = read(get(game.storageKey));
    const stars = obj(save.stars);
    const dates = obj(save.dates);
    const parts = game.parts.map((p) => {
      const levels = p.levels.map((l) => ({
        id: l.id,
        title: l.title,
        stars: Math.min(3, Math.max(0, Number(stars[l.id]) || 0)),
        at: typeof dates[l.id] === "string" ? (dates[l.id] as string) : null,
      }));
      return { name: p.name, emoji: p.emoji, levels, passed: levels.filter((l) => l.stars > 0).length };
    });
    const all = parts.flatMap((p) => p.levels);
    return {
      game,
      parts,
      passed: all.filter((l) => l.stars > 0).length,
      total: all.length,
      stars: all.reduce((a, l) => a + l.stars, 0),
      time: Number(times[gameTimeKey(game.id)]) || 0,
      lastAt: all.map((l) => l.at).filter((d): d is string => !!d).sort().pop() ?? null,
    };
  });
}

export const gameStarted = (r: GameReport) => r.passed > 0 || r.time > 0;

export function gameActivity(reports: GameReport[]): Activity[] {
  return reports.flatMap((r) =>
    r.parts.flatMap((p) =>
      p.levels.flatMap((l, i) =>
        l.at ? [{ at: l.at, meta: { title: r.game.title, path: r.game.path }, label: `${p.name}, уровень ${i + 1}`, ok: true, seconds: 0 }] : [],
      ),
    ),
  );
}
