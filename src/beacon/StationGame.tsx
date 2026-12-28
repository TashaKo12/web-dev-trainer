import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, FastForward, Lightbulb, Play, RotateCcw, Star } from "lucide-react";
import { readDraft, writeDraft } from "../lib/drafts";
import { emitPixel } from "../lib/pixelBus";
import { TheoryButton, TheoryCard, type GameTheory } from "../components/GameTheory";
import { BoltFigure, Dialogue } from "../quest/Dialogue";
import { LevelPath } from "../quest/StationParts";
import { Diploma } from "../quest/Diploma";
import { StationBoard } from "./StationBoard";
import { deckDone, deckOpen, finaleOf, levelOpen, levelsOf, StationMap, stationStars, useStationOpen } from "./StationMap";
import { mapsOf, STATIONS, type Deck, type Station, type StationLevel } from "./data";
import { blockTopicIsNew } from "../components/TopicIntro";
import { WORD_TOPICS, wordTopicKey } from "./ifTopics";
import { WordTopicIntro } from "./IfTopic";
import { initial, parse, parseGrid, run, type RunResult, type State } from "./engine";
import { FitBox, FitDialog } from "../components/FitBox";
import { useRoomBelow } from "../components/useRoomBelow";

// The stations with written commands («Маяк», «Рудник», «Космопорт»): the station map, a deck with its path of levels
// (both look like the first station) and one level — write the code, run it, watch Pixel.

const STEP_MS = 340;
const ASK_MS = 220; // a question of the program: «стена? — нет»
const NEXT_MAP_MS = 900; // the map is passed: a moment to see it before the next one
const FASTER = 0.45; // the second and the third map of a level
/** The goal for the second star: as many lines as the checked solution. */
const bestOf = (station: Station, level: StationLevel) => parse(level.solution, station.lang).prog?.count ?? 99;

/** One run over all maps of a level, map after map, up to the first one that is not passed. */
type Show = { frames: (State & { map: number })[]; last: RunResult };

const lines = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "строка" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "строки" : "строк");

function Stars({ n, size = "h-4 w-4" }: { n: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3].map((k) => (
        <Star key={k} className={`${size} ${k <= n ? "text-amber-400" : "text-slate-300"}`} fill="currentColor" strokeWidth={1.5} />
      ))}
    </span>
  );
}

function Locked({ text, to, label }: { text: string; to: string; label: string }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white/90 p-8 text-center">
      <p className="mb-4 text-5xl">🔒</p>
      <p className="mb-4 font-bold text-slate-600">{text}</p>
      <Link to={to} className="font-bold text-violet-600">
        {label} →
      </Link>
    </div>
  );
}

export function StationHome({ station }: { station: Station }) {
  const save = stationStars[station.id].use();
  const open = useStationOpen(station);
  const location = useLocation();
  const [screen, setScreen] = useState<"story" | "lang" | "outro" | "diploma" | null>(() => {
    const asked = location.state as { outro?: boolean; lang?: boolean } | null;
    return asked?.outro ? "outro" : !save.intro ? "story" : asked?.lang ? "lang" : null;
  });

  if (!open) return <Locked {...station.closed} />;

  const title = <h1 className="mb-6 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl dark:text-slate-100">{station.title}</h1>;
  if (screen === "story" || screen === "outro")
    return (
      <div className="py-4">
        {title}
        <Dialogue
          key={screen}
          lines={screen === "story" ? station.intro : station.outro}
          doneLabel={screen === "story" ? "Узнать новые слова" : "Ура!"}
          onDone={() => setScreen(screen === "story" ? "lang" : station.id === "port" ? "diploma" : null)}
        />
      </div>
    );
  if (screen === "diploma")
    return (
      <div className="py-4">
        <PortDiploma station={station} />
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setScreen(null)} className="rounded-full px-4 py-2 font-bold text-violet-600">
            {station.map} →
          </button>
        </div>
      </div>
    );
  if (screen === "lang")
    return (
      <div>
        {title}
        <TheoryCard
          theory={station.language}
          doneLabel={station.start}
          onDone={() => {
            stationStars[station.id].markIntro();
            setScreen(null);
          }}
        />
      </div>
    );

  return (
    <div>
      <StationMap station={station} onLanguage={() => setScreen("lang")} />
      <div className="mt-8 flex justify-center">
        <button type="button" onClick={() => setScreen("story")} className="rounded-full px-4 py-2 text-sm font-bold text-slate-400 hover:text-violet-600">
          Посмотреть начало истории ещё раз
        </button>
      </div>
    </div>
  );
}

function PortDiploma({ station }: { station: Station }) {
  const save = stationStars[station.id].use();
  const levels = levelsOf(station);
  return (
    <Diploma
      title="Капитан космопорта"
      text="за то, что робот Пиксель научился писать настоящий код: зажёг маяк, вывел шахтёров из рудника и отправил корабль домой. Его программы умеют повторять, выбирать, помнить и считать!"
      stars={levels.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0)}
      total={levels.length * 3}
      note="🗼 Маяк · ⛏️ Рудник · 🚀 Космопорт"
    />
  );
}

/** One deck: its theory (before the first level, later with the button) and the path of levels, like a bay of the first station. */
function DeckPage({ station, deck }: { station: Station; deck: Deck }) {
  const save = stationStars[station.id].use();
  const open = useStationOpen(station);
  const home = `/${station.id}`;
  // a deck whose first level has its own topic shows that one instead: not two pages in a row
  const [theory, setTheory] = useState(() => deck.levels.every((l) => !(save.stars[l.id] > 0)) && !WORD_TOPICS.some((t) => t.station === station.id && t.before === deck.levels[0].id));
  const finale = deck === finaleOf(station);

  if (!open) return <Locked {...station.closed} />;
  // opened from the common map for the first time: the story and the new words come first
  if (!save.intro) return <Navigate to={home} replace />;
  if (!deckOpen(station, save.stars, deck)) return <Locked text={finale ? station.finale.locked : `Тут пока закрыто. ${station.before} ${deck.id - 1}!`} to={home} label={station.map} />;

  const done = deckDone(save.stars, deck);
  const heading = (
    <div className="mb-8 text-center">
      <p className="text-5xl">{deck.emoji}</p>
      <p className="mt-2 text-sm font-extrabold uppercase tracking-wide text-violet-500">{finale ? "Финал" : `${station.part} ${deck.id}`}</p>
      <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">{deck.name}</h1>
    </div>
  );
  if (theory)
    return (
      <div>
        {heading}
        <TheoryCard theory={deck.theory} onDone={() => setTheory(false)} doneLabel="Понятно, к уровням!" />
      </div>
    );
  return (
    <div>
      {heading}
      <div className="-mt-4 mb-6 flex justify-center">
        <TheoryButton onClick={() => setTheory(true)} />
      </div>
      {done && !finale && (
        <p className="mx-auto mb-6 max-w-md rounded-2xl bg-emerald-50 p-3 text-center font-bold text-emerald-700">
          {station.repaired(deck.letter)} Можно перепройти уровни и собрать все звёзды.
        </p>
      )}
      {done && finale && (
        <div className="mx-auto mb-6 flex max-w-md justify-center">
          <Link to={home} state={{ outro: true }} className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 font-extrabold text-white shadow">
            {station.finale.outro}
          </Link>
        </div>
      )}
      <LevelPath
        levels={deck.levels.map((l) => ({
          id: l.id,
          title: l.title,
          boss: l.boss,
          open: levelOpen(station, save.stars, levelsOf(station).indexOf(l)),
          stars: save.stars[l.id] ?? 0,
          to: `${home}/${l.id}`,
        }))}
      />
    </div>
  );
}

/** The code: line numbers on the left, Tab makes an indent, Enter keeps it (and adds one after «повтори», «если», «команда»…). */
function CodeEditor({
  value,
  onChange,
  readOnly,
  active,
  error,
  area,
}: {
  value: string;
  onChange: (v: string) => void;
  readOnly: boolean;
  active: number | null;
  error: number | null;
  area: RefObject<HTMLTextAreaElement | null>;
}) {
  const count = Math.max(value.split("\n").length, 8);
  function insert(el: HTMLTextAreaElement, text: string) {
    const a = el.selectionStart;
    const b = el.selectionEnd;
    onChange(value.slice(0, a) + text + value.slice(b));
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = a + text.length;
    });
  }
  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (readOnly) return;
    const el = e.currentTarget;
    if (e.key === "Tab") {
      e.preventDefault();
      insert(el, "    ");
    } else if (e.key === "Enter") {
      e.preventDefault();
      const lineStart = value.lastIndexOf("\n", el.selectionStart - 1) + 1;
      const current = value.slice(lineStart, el.selectionStart);
      let pad = current.match(/^\s*/)?.[0] ?? "";
      // \b does not see Russian letters: check for a space or the end of the line instead
      if (/^\s*(повтори|команда|если|иначе|пока)(?=\s|$)/i.test(current)) pad += "    ";
      insert(el, "\n" + pad);
    }
  }
  return (
    <div className="flex overflow-hidden rounded-2xl border-2 border-[#334155] bg-[#0f172a] font-mono text-lg leading-7">
      <div className="select-none bg-[#1e293b] py-3 text-right text-[#64748b]" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className={`px-3 ${error === i + 1 ? "bg-[#be123c] text-white" : active === i + 1 ? "bg-[#facc15] font-bold text-[#422006]" : ""}`}>
            {i + 1}
          </div>
        ))}
      </div>
      <textarea
        ref={area}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        readOnly={readOnly}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        wrap="off"
        placeholder={"вперёд\nсвети"}
        aria-label="Код Пикселя"
        className="min-w-0 flex-1 resize-none overflow-x-auto overflow-y-hidden bg-transparent px-3 py-3 text-[#a7f3d0] caret-[#fde047] outline-none placeholder:text-[#334155]"
        style={{ height: `${count * 1.75 + 1.5}rem` }}
      />
    </div>
  );
}

/** "/beacon/2" is a deck, "/beacon/2-1" — a level. Each gets a fresh screen. */
export function StationLevelPage({ station }: { station: Station }) {
  const { level } = useParams();
  const deck = station.decks.find((d) => String(d.id) === level);
  return deck ? <DeckPage key={level} station={station} deck={deck} /> : <LevelScreen key={level} station={station} />;
}

/** What to do on this map, in a line under it. */
function goalOf(level: StationLevel) {
  const cells = mapsOf(level).flatMap((m) => m.map).join("");
  const parts = [
    cells.includes("o") && "зажги все 💡",
    cells.includes("x") && "вставь батарейки 🔋 во все розетки 🔌",
    cells.includes("c") && "возьми все 💎",
    cells.includes("k") && "разбей все 🪨",
    cells.includes("T") && "скажи ответ компьютеру 🖥️",
    cells.includes("E") && "дойди до выхода 🚪",
  ].filter(Boolean) as string[];
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} и ${parts[parts.length - 1]}` : (parts[0] ?? "");
  return text.charAt(0).toUpperCase() + text.slice(1) + ".";
}

function LevelScreen({ station }: { station: Station }) {
  const { level: param } = useParams();
  const navigate = useNavigate();
  const side = useRoomBelow<HTMLDivElement>(20);
  const home = `/${station.id}`;
  const draft = `${station.id}:${param}`;
  const save = stationStars[station.id].use();
  const open = useStationOpen(station);
  const all = levelsOf(station);
  const index = all.findIndex((l) => l.id === param);
  const level = all[index];
  const deck = station.decks.find((d) => d.levels.some((l) => l.id === param));
  const maps = useMemo(() => (level ? mapsOf(level).map((m) => ({ ...m, grid: parseGrid(m.map) })) : []), [level]);
  const best = useMemo(() => (level ? bestOf(station, level) : 0), [station, level]);
  const [picked, setPicked] = useState(0); // the map the child looks at while nothing runs
  const [code, setCode] = useState(() => {
    const saved = readDraft(draft);
    return saved?.trim() ? saved : (level?.starter ?? "");
  });
  const [result, setResult] = useState<Show | null>(null);
  const [shown, setShown] = useState(0);
  const [allWords, setAllWords] = useState(false); // a render after it opens: the column finds its size again
  const [hurry, setHurry] = useState(false); // «Быстрее» was pressed during this run
  const [message, setMessage] = useState<{ tone: "bad" | "good"; text: string } | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0); // runs stopped by a misspelled word
  const [hint, setHint] = useState(false);
  const [won, setWon] = useState<{ stars: number; count: number } | null>(null);
  const [theory, setTheory] = useState<GameTheory | null>(null);
  // the last topic about «если» up to this level: opens by itself before the level that needs it first
  const topic = deck && WORD_TOPICS.filter((t) => t.station === station.id && deck.levels.slice(0, deck.levels.indexOf(level) + 1).some((l) => l.id === t.before)).pop();
  const [reading, setReading] = useState(() => !!topic && topic.before === level.id && blockTopicIsNew(wordTopicKey(topic), (save.stars[level.id] ?? 0) > 0));

  const area = useRef<HTMLTextAreaElement>(null);

  const playing = result !== null && shown < result.frames.length - 1;

  // play the run frame by frame, then tell what happened
  useEffect(() => {
    if (!result || !level) return;
    if (shown < result.frames.length - 1) {
      const now = result.frames[shown];
      const ms = (now.event === "win" ? NEXT_MAP_MS : now.ask ? ASK_MS : STEP_MS) * (now.map > 0 && now.event !== "win" ? FASTER : 1) * (hurry ? 0.2 : 1);
      const t = setTimeout(() => setShown((s) => s + 1), ms);
      return () => clearTimeout(t);
    }
    if (result.last.outcome === "win") {
      const count = parse(code, station.lang).prog?.count ?? 99;
      const stars = 1 + (count <= best ? 1 : 0) + (mistakes === 0 ? 1 : 0);
      stationStars[station.id].finish(level.id, stars);
      emitPixel("complete");
      setWon({ stars, count });
    } else {
      emitPixel("wrong");
      const failed = result.frames[shown].map;
      setPicked(failed);
      setMessage({ tone: "bad", text: `${maps.length > 1 ? `Карта ${failed + 1}. ` : ""}${result.last.msg}` });
      setErrorLine(result.last.line ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, shown, hurry]);

  if (!level || !deck) return <p className="text-center text-slate-500">Такого уровня нет. <Link to={home} className="font-bold text-violet-600">{station.map}</Link></p>;
  if (!open) return <Locked {...station.closed} />;
  if (!levelOpen(station, save.stars, index)) return <Locked text="Этот уровень пока закрыт. Пройди предыдущий!" to={home} label={station.map} />;

  if (reading && topic) return <WordTopicIntro topic={topic} passed={(save.stars[topic.before] ?? 0) > 0} onDone={() => setReading(false)} />;
  if (theory)
    return (
      <div>
        <p className="mb-4 text-center text-sm font-extrabold uppercase tracking-wide text-violet-500">
          {deck.emoji} {deck.name}
        </p>
        <TheoryCard theory={theory} onDone={() => setTheory(null)} doneLabel="Понятно, пишу код!" />
      </div>
    );

  function edit(v: string) {
    setCode(v);
    writeDraft(draft, v);
    setResult(null);
    setShown(0);
    setErrorLine(null);
    setMessage(null);
  }

  /** A press on a word of the cheat sheet: it goes to the empty line with the cursor, or to a new line under it. */
  function type(word: string) {
    const el = area.current;
    if (!el || playing) return;
    const at = document.activeElement === el ? el.selectionStart : code.length;
    const from = code.lastIndexOf("\n", at - 1) + 1;
    const end = code.indexOf("\n", at) < 0 ? code.length : code.indexOf("\n", at);
    const before = code.slice(0, end) + (code.slice(from, end).trim() ? "\n" : "") + word;
    edit(before + code.slice(end));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(before.length, before.length);
    });
  }

  function start() {
    const p = parse(code, station.lang);
    setWon(null);
    if (!p.prog) {
      // an empty place in the code that was given is not a misspelled word
      if (!(level.starter && p.msg.includes("пусто"))) setMistakes((m) => m + 1);
      setErrorLine(p.line || null);
      setMessage({ tone: "bad", text: p.msg });
      setResult(null);
      emitPixel("wrong");
      return;
    }
    const missing = (level.require ?? []).find((w) => !p.prog!.used.includes(w));
    if (missing) {
      setErrorLine(null);
      setMessage({ tone: "bad", text: `В этом уровне учимся слову «${missing}» — используй его в коде!` });
      return;
    }
    setErrorLine(null);
    setHurry(false);
    setMessage({ tone: "good", text: station.reading });
    setShown(0);
    const frames: Show["frames"] = [];
    let last: RunResult | null = null;
    for (const [i, m] of maps.entries()) {
      last = run(m.grid, m.start, p.prog, m.say);
      frames.push(...last.frames.map((f) => ({ ...f, map: i })));
      if (last.outcome !== "win") break;
    }
    if (last) setResult({ frames, last });
  }

  function reset() {
    setResult(null);
    setShown(0);
    setErrorLine(null);
    setMessage(null);
  }

  const mapIndex = result ? result.frames[shown].map : picked;
  const { grid, start: startAt } = maps[mapIndex];
  const state = result ? result.frames[shown] : initial(grid, startAt);
  const parsed = parse(code, station.lang);
  const count = parsed.prog ? parsed.prog.count : code.split("\n").filter((l) => l.trim() && !["конец", "иначе"].includes(l.trim().toLowerCase())).length;
  // the cheat sheet: at the lighthouse — every word so far; later there are too many, so the new ones are in sight and the rest unfolds
  const known = station.lang === 2 ? station.decks.slice(0, deck.id).flatMap((d) => d.words) : deck.words;
  const before =
    station.lang === 2
      ? []
      : [
          ...STATIONS.slice(0, STATIONS.indexOf(station)).map((s) => ({ title: s.title, words: s.decks.flatMap((d) => d.words.map((w) => w.word)) })),
          { title: station.title, words: station.decks.slice(0, deck.id - 1).flatMap((d) => d.words.map((w) => w.word)) },
        ]
          .map((b, i, list) => ({ ...b, words: [...new Set(b.words)].filter((w) => !list.slice(0, i).some((p) => p.words.includes(w))) }))
          .filter((b) => b.words.length);
  // only the very first words may be pressed: from the second deck on, the child writes everything
  const pressable = station.id === "beacon" && deck.id === 1;
  const next = all[index + 1];
  const deckFinished = deck.levels[deck.levels.length - 1].id === level.id;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 low:mb-1.5 low:items-center">
        <div className="low:flex low:flex-row-reverse low:items-baseline low:gap-3">
          <p className="text-sm font-extrabold uppercase tracking-wide text-violet-500">
            {deck.emoji} {deck.name} · уровень {level.id.split("-")[1]} из {deck.levels.length}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-800 sm:text-3xl low:!text-xl dark:text-slate-100">
            {level.boss && "👑 "}
            {level.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Stars n={save.stars[level.id] ?? 0} size="h-6 w-6" />
          <button type="button" onClick={() => (topic ? setReading(true) : setTheory(deck.theory))} className="inline-flex items-center gap-1.5 rounded-full border-2 border-violet-200 bg-white px-4 py-1.5 text-sm font-extrabold text-violet-600 low:py-0.5 hover:border-violet-400">
            <BookOpen className="h-4 w-4" strokeWidth={2.4} /> Теория
          </button>
          <button type="button" onClick={() => setTheory(station.language)} className="rounded-full border-2 border-slate-200 bg-white px-4 py-1.5 text-sm font-bold text-slate-500 low:py-0.5 hover:border-violet-300">
            {station.lang === 2 ? "Все команды" : "Новые слова"}
          </button>
        </div>
      </div>

      <div className="mb-5 flex items-end gap-3 low:mb-2.5">
        <BoltFigure className="w-14 shrink-0 sm:w-16 low:!w-10" />
        <div
          className={`flex-1 rounded-3xl rounded-bl-md border px-4 py-3 font-semibold low:py-1.5 ${
            message?.tone === "bad" ? "border-rose-200 bg-rose-50 text-rose-800" : message ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-orange-200 bg-orange-50 text-slate-700"
          }`}
        >
          {message?.text ?? (level.starter && code === level.starter ? `${level.intro} «Если» уже стоит в коде — допиши команды.` : level.intro)}
          {hint && (
            <p className="mt-2 flex items-start gap-2 text-sm text-amber-800">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} /> {level.hint}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] low:!grid-cols-[minmax(0,1fr)_minmax(0,1fr)] low:gap-4">
        <div>
          {station.lang > 2 && (
            <div className="mb-2 flex min-h-[2.25rem] flex-wrap items-center justify-center gap-2 text-sm font-extrabold">
              {maps.length > 1 &&
                maps.map((_, i) => {
                  const passed = !!result && (i < mapIndex || (i === mapIndex && state.event === "win"));
                  return (
                    <button
                      key={i}
                      type="button"
                      disabled={playing}
                      aria-pressed={i === mapIndex}
                      onClick={() => {
                        reset();
                        setPicked(i);
                      }}
                      className={`rounded-full border-2 px-3 py-1 ${i === mapIndex ? "border-violet-500 bg-violet-600 text-white" : "border-slate-200 bg-white text-slate-500 hover:border-violet-300"}`}
                    >
                      {passed ? "✓ " : ""}Карта {i + 1}
                    </button>
                  );
                })}
              {state.vars.map((v) => (
                <span key={v.name} className="rounded-lg bg-[#0f172a] px-2.5 py-1 font-mono text-[#fde047]">
                  {v.name} = {v.value}
                </span>
              ))}
              {/* the question the program has just asked, or what it has told the computer */}
              {(state.ask || state.event === "say") && (
                <span className={`rounded-lg px-2.5 py-1 text-white ${state.ask && !state.ask.yes ? "bg-[#be123c]" : "bg-[#047857]"}`}>
                  {state.ask ? `${state.ask.text}? ${state.ask.yes ? "Да" : "Нет"}` : `🖥️ ${state.said}`}
                </span>
              )}
            </div>
          )}
          <StationBoard grid={grid} state={state} />
          <p className="mt-3 text-center text-sm font-semibold text-slate-400 low:mt-1.5">{goalOf(level)}</p>
        </div>

        <div ref={side.ref} className="self-start">
        <FitBox room={side.room} min={0.55} grow className="flex flex-col gap-4 low:gap-2.5">
          <div className="flex shrink-0 flex-col rounded-xl border border-[#e6e7ee] bg-white p-4 shadow-sm low:p-2.5">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Код Пикселя</p>
              <p className="text-sm font-bold text-slate-400">
                {count} {lines(count)} · цель — не больше {best}
              </p>
            </div>
            {/* the whole program is always in sight: when it is long, everything gets a little smaller */}
            <CodeEditor value={code} onChange={edit} readOnly={playing} active={result ? state.line : null} error={errorLine} area={area} />
            <div className="mt-3 flex shrink-0 flex-wrap gap-2 low:mt-2">
              <button
                type="button"
                onClick={playing ? () => setHurry(true) : start}
                disabled={playing ? hurry : !code.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 font-extrabold text-white shadow disabled:opacity-40"
              >
                {playing ? <FastForward className="h-4 w-4" fill="currentColor" strokeWidth={2} /> : <Play className="h-4 w-4" fill="currentColor" strokeWidth={2} />}
                {playing ? "Быстрее" : "Запустить"}
              </button>
              <button type="button" onClick={reset} disabled={!result} className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-200 px-4 py-2 font-bold text-slate-600 disabled:opacity-40">
                <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> Сначала
              </button>
              <button type="button" onClick={() => setHint(true)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-bold text-amber-600 hover:bg-amber-50">
                <Lightbulb className="h-4 w-4" strokeWidth={2.2} /> Подсказка
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-[#e6e7ee] bg-white p-4 shadow-sm low:p-2.5">
            <p className="mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500">Шпаргалка</p>
            <ul className={`grid sm:grid-cols-[repeat(auto-fill,minmax(min(16.5rem,45%),1fr))] ${known.length > 6 ? "gap-x-1.5 low:-my-1" : "gap-1.5"}`}>
              {known.map((w, i) => {
                const row = (
                  <>
                    <code className="shrink-0 whitespace-nowrap rounded-md bg-[#0f172a] px-2 py-0.5 font-mono text-sm font-bold text-[#a7f3d0]">{w.word}</code>
                    <span className="text-sm text-slate-500">{w.about}</span>
                  </>
                );
                return (
                  <li key={i}>
                    {pressable ? (
                      <button
                        type="button"
                        disabled={playing}
                        onMouseDown={(e) => e.preventDefault() /* the cursor stays in the code */}
                        onClick={() => type(w.word)}
                        className="flex w-full items-baseline gap-2 rounded-xl px-2 py-1 text-left hover:bg-violet-50"
                      >
                        {row}
                      </button>
                    ) : (
                      <div className={`flex items-baseline gap-2 px-2 ${known.length > 6 ? "py-0.5" : "py-1"}`}>{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            {before.length > 0 && (
              <details className="mt-1" open={allWords} onToggle={(e) => setAllWords(e.currentTarget.open)}>
                <summary className="cursor-pointer text-sm font-bold text-violet-600">Слова, которые ты уже знаешь</summary>
                {before.map((b) => (
                  <p key={b.title} className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
                    {b.title}:
                    {b.words.map((w, i) => (
                      <code key={i} className="whitespace-nowrap rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-600">
                        {w}
                      </code>
                    ))}
                  </p>
                ))}
              </details>
            )}
            <p className="mt-2 text-xs text-slate-400">Одна команда — одна строка. {pressable ? "Команду можно напечатать или нажать на неё здесь." : "Tab делает отступ."}</p>
          </div>
        </FitBox>
        </div>
      </div>

      {won && (
        <FitDialog>
            <p className="text-sm font-extrabold uppercase tracking-wide text-emerald-500">Уровень пройден!</p>
            <div className="my-3 flex justify-center">
              <Stars n={won.stars} size="h-14 w-14" />
            </div>
            <ul className="mb-4 space-y-1 text-left text-sm font-semibold text-slate-600">
              <li>⭐ {maps.length > 1 ? "Программа прошла все карты" : "Программа сработала"}</li>
              <li className={won.count <= best ? "" : "text-slate-400"}>
                {won.count <= best ? "⭐" : "☆"} Не больше {best} {lines(best)} (у тебя {won.count})
              </li>
              <li className={mistakes === 0 ? "" : "text-slate-400"}>
                {mistakes === 0 ? "⭐" : "☆"} Без ошибок в словах{mistakes ? ` (ошибок: ${mistakes})` : ""}
              </li>
            </ul>
            {deckFinished && deck.letter && (
              <p className="mb-4 rounded-2xl bg-amber-50 p-3 font-extrabold text-amber-700">{station.won(deck.letter)}</p>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => { setWon(null); reset(); }} className="rounded-full border-2 border-slate-200 px-5 py-2.5 font-bold text-slate-600">
                Ещё раз
              </button>
              <button
                type="button"
                onClick={() => (!next ? navigate(home, { state: { outro: true } }) : navigate(deckFinished ? home : `${home}/${next.id}`))}
                className="rounded-lg bg-[#4d16c9] hover:bg-[#4514b5] px-6 py-2.5 font-extrabold text-white shadow"
              >
                {!next ? station.finale.win : deckFinished ? `${station.map} →` : "Следующий уровень →"}
              </button>
            </div>
        </FitDialog>
      )}
    </div>
  );
}
