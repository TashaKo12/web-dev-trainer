import { useEffect, useMemo, useState, type KeyboardEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, Lightbulb, Play, RotateCcw, Star } from "lucide-react";
import { readDraft, writeDraft } from "../lib/drafts";
import { createStarStore } from "../lib/gameStars";
import { emitPixel } from "../lib/pixelBus";
import { TheoryButton, TheoryCard, type GameTheory } from "../components/GameTheory";
import { BoltFigure, Dialogue } from "../quest/Dialogue";
import { LevelPath, PrizeSlot, SealedFinale, StationCard } from "../quest/StationParts";
import { bayDone, useQuest } from "../quest/progress";
import { BeaconBoard } from "./BeaconBoard";
import { ALL_LEVELS, BEACON_INTRO, BEACON_OUTRO, DECKS, LANGUAGE_THEORY, type Deck } from "./data";
import { initial, parse, parseGrid, run, type RunResult } from "./engine";
import { BannerFrame } from "../components/CatalogBanner";
import { FitBox, FitDialog } from "../components/FitBox";
import { useRoomBelow } from "../components/useRoomBelow";

// Станция «Маяк»: the station map, a deck with its path of levels (both look like the first station)
// and one level — write the code, run it, watch Pixel.

export const beaconStars = createStarStore("wdt:beacon", "beacon", () => ALL_LEVELS.map((l) => l.id));

const FINALE_BAY = 7; // the Heart of the first station: the lighthouse is seen from there
const STEP_MS = 340;
const FINALE = DECKS[DECKS.length - 1];
const LETTER_DECKS = DECKS.filter((d) => d !== FINALE);
const deckDone = (stars: Record<string, number>, d: Deck) => d.levels.every((l) => (stars[l.id] ?? 0) > 0);
const levelOpen = (stars: Record<string, number>, i: number) => i === 0 || (stars[ALL_LEVELS[i - 1].id] ?? 0) > 0;
const deckOpen = (stars: Record<string, number>, d: Deck) => levelOpen(stars, ALL_LEVELS.indexOf(d.levels[0]));
/** The goal for the second star: as many lines as the checked solution. */
const BEST: Record<string, number> = Object.fromEntries(
  ALL_LEVELS.map((l) => {
    const p = parse(l.solution);
    return [l.id, p.ok ? p.prog.count : 99];
  }),
);
/** Unsent code of every level: kept while the page is open. */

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

export function BeaconHome() {
  const save = beaconStars.use();
  const quest = useQuest();
  const location = useLocation();
  const [screen, setScreen] = useState<"story" | "lang" | "outro" | null>(() =>
    (location.state as { outro?: boolean } | null)?.outro ? "outro" : !save.intro ? "story" : null,
  );

  if (!bayDone(quest, FINALE_BAY))
    return <Locked text="Маяк виден только из Сердца первой станции. Сначала пройди «Тайну станции» до конца!" to="/quest" label="К первой станции" />;

  const title = <h1 className="mb-6 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl dark:text-slate-100">Станция «Маяк»</h1>;
  if (screen === "story" || screen === "outro")
    return (
      <div className="py-4">
        {title}
        <Dialogue
          key={screen}
          lines={screen === "story" ? BEACON_INTRO : BEACON_OUTRO}
          doneLabel={screen === "story" ? "Узнать язык маяка" : "Ура!"}
          onDone={() => setScreen(screen === "story" ? "lang" : null)}
        />
      </div>
    );
  if (screen === "lang")
    return (
      <div>
        {title}
        <TheoryCard
          theory={LANGUAGE_THEORY}
          doneLabel="Понятно, чиним маяк!"
          onDone={() => {
            beaconStars.markIntro();
            setScreen(null);
          }}
        />
      </div>
    );

  const total = ALL_LEVELS.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const letters = LETTER_DECKS.filter((d) => deckDone(save.stars, d)).length;
  const finaleOpen = deckOpen(save.stars, FINALE);
  const finaleDone = deckDone(save.stars, FINALE);
  const letterSlot = (d: Deck, size?: string) => (
    <PrizeSlot key={d.id} color="#f59e0b" got={deckDone(save.stars, d)} size={size}>
      {d.letter}
    </PrizeSlot>
  );
  const deckCard = (d: Deck) => (
    <StationCard
      key={d.id}
      to={`/beacon/${d.id}`}
      emoji={d.emoji}
      kicker={`Палуба ${d.id}`}
      name={d.name}
      text={deckDone(save.stars, d) ? `Починена! На башне горит «${d.letter}».` : d.about}
      prize={letterSlot(d)}
      lock={deckOpen(save.stars, d) ? null : `Сначала почини палубу ${d.id - 1}`}
      passed={d.levels.filter((l) => (save.stars[l.id] ?? 0) > 0).length}
      total={d.levels.length}
    />
  );

  return (
    <div>
      <BannerFrame>
        <div className="flex items-center justify-center gap-5 px-6 py-6 text-white sm:gap-8 sm:py-9">
          <span className="text-6xl sm:text-8xl" aria-hidden="true">
            🗼
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-violet-100">Вторая станция</p>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">Станция «Маяк»</h1>
            <p className="mt-2 text-sm font-semibold text-violet-100 sm:text-base">Пиши команды словами и зажги огни маяка.</p>
          </div>
        </div>
      </BannerFrame>

      <div className="mb-6 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          🔤 Буквы: {letters} из {LETTER_DECKS.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {total} из {ALL_LEVELS.length * 3}
        </span>
        <button type="button" onClick={() => setScreen("lang")} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-4 py-2 text-amber-800 shadow-sm hover:bg-amber-200">
          <BookOpen className="h-4 w-4" strokeWidth={2.2} /> Язык маяка: все команды
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {LETTER_DECKS.slice(0, 2).map(deckCard)}
        <SealedFinale
          className="sm:col-span-2"
          to={`/beacon/${FINALE.id}`}
          open={finaleOpen}
          kicker={FINALE.name}
          icon={finaleDone ? "🗼" : finaleOpen ? "🔓" : "🔒"}
          left={LETTER_DECKS.slice(0, 2).map((d) => letterSlot(d, "h-9 w-9"))}
          right={LETTER_DECKS.slice(2).map((d) => letterSlot(d, "h-9 w-9"))}
          text={
            finaleDone
              ? "Маяк горит! Нажми, чтобы снова зажечь большой огонь или узнать секрет маяка."
              : finaleOpen
                ? "Все буквы горят! Нажми — и зажги большой огонь маяка."
                : "Здесь спит большой огонь маяка. Он проснётся, когда загорятся все четыре буквы."
          }
        />
        {LETTER_DECKS.slice(2).map(deckCard)}
      </div>

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={() => setScreen("story")} className="rounded-full px-4 py-2 text-sm font-bold text-slate-400 hover:text-violet-600">
          Посмотреть начало истории ещё раз
        </button>
      </div>
    </div>
  );
}

/** One deck: its theory (before the first level, later with the button) and the path of levels, like a bay of the first station. */
function DeckPage({ deck }: { deck: Deck }) {
  const save = beaconStars.use();
  const quest = useQuest();
  const [theory, setTheory] = useState(() => deck.levels.every((l) => !(save.stars[l.id] > 0)));
  const finale = deck === FINALE;

  if (!bayDone(quest, FINALE_BAY)) return <Locked text="Маяк откроется после первой станции." to="/quest" label="К первой станции" />;
  if (!deckOpen(save.stars, deck))
    return <Locked text={finale ? "Вершина откроется, когда загорятся все четыре буквы!" : `Палуба ещё закрыта. Сначала почини палубу ${deck.id - 1}!`} to="/beacon" label="На карту маяка" />;

  const done = deckDone(save.stars, deck);
  const heading = (
    <div className="mb-8 text-center">
      <p className="text-5xl">{deck.emoji}</p>
      <p className="mt-2 text-sm font-extrabold uppercase tracking-wide text-violet-500">{finale ? "Финал" : `Палуба ${deck.id}`}</p>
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
          Палуба починена — на башне горит «{deck.letter}»! Можно перепройти уровни и собрать все звёзды.
        </p>
      )}
      {done && finale && (
        <div className="mx-auto mb-6 flex max-w-md justify-center">
          <Link to="/beacon" state={{ outro: true }} className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-2.5 font-extrabold text-white shadow">
            🗼 Секрет маяка
          </Link>
        </div>
      )}
      <LevelPath
        levels={deck.levels.map((l) => ({
          id: l.id,
          title: l.title,
          boss: l.boss,
          open: levelOpen(save.stars, ALL_LEVELS.indexOf(l)),
          stars: save.stars[l.id] ?? 0,
          to: `/beacon/${l.id}`,
        }))}
      />
    </div>
  );
}

/** The code: line numbers on the left, Tab makes an indent, Enter keeps it (and adds one after «повтори» or «команда»). */
function CodeEditor({
  value,
  onChange,
  readOnly,
  active,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  readOnly: boolean;
  active: number | null;
  error: number | null;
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
      if (/^\s*(повтори|команда)(?=\s|$)/i.test(current)) pad += "    ";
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
        className="min-w-0 flex-1 resize-none overflow-x-auto bg-transparent px-3 py-3 text-[#a7f3d0] caret-[#fde047] outline-none placeholder:text-[#334155]"
        style={{ height: `${count * 1.75 + 1.5}rem` }}
      />
    </div>
  );
}

/** "/beacon/2" is a deck, "/beacon/2-1" — a level. Each gets a fresh screen. */
export function BeaconLevelPage() {
  const { level } = useParams();
  const deck = DECKS.find((d) => String(d.id) === level);
  return deck ? <DeckPage key={level} deck={deck} /> : <LevelScreen key={level} />;
}

function LevelScreen() {
  const { level: param } = useParams();
  const navigate = useNavigate();
  const side = useRoomBelow<HTMLDivElement>(20);
  const save = beaconStars.use();
  const quest = useQuest();
  const index = ALL_LEVELS.findIndex((l) => l.id === param);
  const level = ALL_LEVELS[index];
  const deck = DECKS.find((d) => d.levels.some((l) => l.id === param));
  const grid = useMemo(() => parseGrid(level?.map ?? ["."]), [level]);
  const [code, setCode] = useState(() => readDraft(`beacon:${param}`) ?? "");
  const [result, setResult] = useState<RunResult | null>(null);
  const [shown, setShown] = useState(0);
  const [message, setMessage] = useState<{ tone: "bad" | "good"; text: string } | null>(null);
  const [errorLine, setErrorLine] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0); // runs stopped by a misspelled word
  const [hint, setHint] = useState(false);
  const [won, setWon] = useState<{ stars: number; count: number } | null>(null);
  const [theory, setTheory] = useState<GameTheory | null>(null);

  const playing = result !== null && shown < result.frames.length - 1;

  // play the run frame by frame, then tell what happened
  useEffect(() => {
    if (!result || !level) return;
    if (shown < result.frames.length - 1) {
      const t = setTimeout(() => setShown((s) => s + 1), STEP_MS);
      return () => clearTimeout(t);
    }
    if (result.outcome === "win") {
      const p = parse(code);
      const count = p.ok ? p.prog.count : 99;
      const stars = 1 + (count <= BEST[level.id] ? 1 : 0) + (mistakes === 0 ? 1 : 0);
      beaconStars.finish(level.id, stars);
      emitPixel("complete");
      setWon({ stars, count });
    } else {
      emitPixel("wrong");
      setMessage({ tone: "bad", text: result.msg });
      setErrorLine(result.line ?? null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result, shown]);

  if (!level || !deck) return <p className="text-center text-slate-500">Такого уровня нет. <Link to="/beacon" className="font-bold text-violet-600">На карту маяка</Link></p>;
  if (!bayDone(quest, FINALE_BAY)) return <Locked text="Маяк откроется после первой станции." to="/quest" label="К первой станции" />;
  if (!levelOpen(save.stars, index)) return <Locked text="Этот уровень пока закрыт. Пройди предыдущий!" to="/beacon" label="На карту маяка" />;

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
    writeDraft(`beacon:${level.id}`, v);
    setResult(null);
    setShown(0);
    setErrorLine(null);
    setMessage(null);
  }

  function start() {
    const p = parse(code);
    setWon(null);
    if (!p.ok) {
      setMistakes((m) => m + 1);
      setErrorLine(p.line || null);
      setMessage({ tone: "bad", text: p.msg });
      setResult(null);
      emitPixel("wrong");
      return;
    }
    const missing = (level.require ?? []).find((w) => !p.prog.used.includes(w));
    if (missing) {
      setErrorLine(null);
      setMessage({ tone: "bad", text: `В этом уровне учимся слову «${missing}» — используй его в коде!` });
      return;
    }
    setErrorLine(null);
    setMessage({ tone: "good", text: "Маяк читает код…" });
    setShown(0);
    setResult(run(grid, level.start, p.prog));
  }

  function reset() {
    setResult(null);
    setShown(0);
    setErrorLine(null);
    setMessage(null);
  }

  const state = result ? result.frames[shown] : initial(grid, level.start);
  const parsed = parse(code);
  const count = parsed.ok ? parsed.prog.count : code.split("\n").filter((l) => l.trim() && l.trim().toLowerCase() !== "конец").length;
  const known = DECKS.slice(0, deck.id).flatMap((d) => d.words);
  const next = ALL_LEVELS[index + 1];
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
          <button type="button" onClick={() => setTheory(deck.theory)} className="inline-flex items-center gap-1.5 rounded-full border-2 border-violet-200 bg-white px-4 py-1.5 text-sm font-extrabold text-violet-600 low:py-0.5 hover:border-violet-400">
            <BookOpen className="h-4 w-4" strokeWidth={2.4} /> Теория
          </button>
          <button type="button" onClick={() => setTheory(LANGUAGE_THEORY)} className="rounded-full border-2 border-slate-200 bg-white px-4 py-1.5 text-sm font-bold text-slate-500 low:py-0.5 hover:border-violet-300">
            Все команды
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
          {message?.text ?? level.intro}
          {hint && (
            <p className="mt-2 flex items-start gap-2 text-sm text-amber-800">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} /> {level.hint}
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] low:!grid-cols-[minmax(0,1fr)_minmax(0,1fr)] low:gap-4">
        <div>
          <BeaconBoard grid={grid} state={state} />
          <p className="mt-3 text-center text-sm font-semibold text-slate-400 low:mt-1.5">
            Зажги все 💡{level.map.join("").includes("x") ? " и вставь батарейки 🔋 во все розетки 🔌" : ""}.
          </p>
        </div>

        <div ref={side.ref} className="self-start">
        <FitBox room={side.room} min={0.55} className="flex flex-col gap-4 low:gap-2.5">
          <div className="flex min-h-0 flex-col rounded-xl border border-[#e6e7ee] bg-white p-4 shadow-sm low:p-2.5">
            <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-extrabold uppercase tracking-wide text-slate-500">Код Пикселя</p>
              <p className="text-sm font-bold text-slate-400">
                {count} {lines(count)} · цель — не больше {BEST[level.id]}
              </p>
            </div>
            <div className="min-h-[7rem] overflow-y-auto rounded-2xl">
              <CodeEditor value={code} onChange={edit} readOnly={playing} active={result ? state.line : null} error={errorLine} />
            </div>
            <div className="mt-3 flex shrink-0 flex-wrap gap-2 low:mt-2">
              <button
                type="button"
                onClick={start}
                disabled={playing || !code.trim()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 font-extrabold text-white shadow disabled:opacity-40"
              >
                <Play className="h-4 w-4" fill="currentColor" strokeWidth={2} /> Запустить
              </button>
              <button type="button" onClick={reset} disabled={!result} className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-200 px-4 py-2 font-bold text-slate-600 disabled:opacity-40">
                <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> Сначала
              </button>
              <button type="button" onClick={() => setHint(true)} className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-bold text-amber-600 hover:bg-amber-50">
                <Lightbulb className="h-4 w-4" strokeWidth={2.2} /> Подсказка
              </button>
            </div>
          </div>

          <div className="min-h-[8rem] shrink overflow-y-auto rounded-xl border border-[#e6e7ee] bg-white p-4 shadow-sm low:min-h-[6rem] low:p-2.5">
            <p className="mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500">Шпаргалка</p>
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {known.map((w, i) => (
                <li key={i} className="flex items-baseline gap-2 px-2 py-1">
                  <code className="rounded-md bg-[#0f172a] px-2 py-0.5 font-mono text-sm font-bold text-[#a7f3d0]">{w.word}</code>
                  <span className="text-sm text-slate-500">{w.about}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-slate-400">Одна команда — одна строка. Tab делает отступ.</p>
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
              <li>⭐ Маяк выполнил код</li>
              <li className={won.count <= BEST[level.id] ? "" : "text-slate-400"}>
                {won.count <= BEST[level.id] ? "⭐" : "☆"} Не больше {BEST[level.id]} {lines(BEST[level.id])} (у тебя {won.count})
              </li>
              <li className={mistakes === 0 ? "" : "text-slate-400"}>
                {mistakes === 0 ? "⭐" : "☆"} Без ошибок в словах{mistakes ? ` (ошибок: ${mistakes})` : ""}
              </li>
            </ul>
            {deckFinished && deck.letter && (
              <p className="mb-4 rounded-2xl bg-amber-50 p-3 font-extrabold text-amber-700">🗼 На башне маяка загорелась буква «{deck.letter}»!</p>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button type="button" onClick={() => { setWon(null); reset(); }} className="rounded-full border-2 border-slate-200 px-5 py-2.5 font-bold text-slate-600">
                Ещё раз
              </button>
              <button
                type="button"
                onClick={() => (!next ? navigate("/beacon", { state: { outro: true } }) : navigate(deckFinished ? "/beacon" : `/beacon/${next.id}`))}
                className="rounded-lg bg-[#4d16c9] hover:bg-[#4514b5] px-6 py-2.5 font-extrabold text-white shadow"
              >
                {!next ? "Маяк горит! →" : deckFinished ? "На карту маяка →" : "Следующий уровень →"}
              </button>
            </div>
        </FitDialog>
      )}
    </div>
  );
}
