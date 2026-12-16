import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router-dom";
import { BookOpen, Check, Lightbulb, Minus, Play, Plus, RotateCcw, ShieldAlert, Star } from "lucide-react";
import { BannerFrame } from "../components/CatalogBanner";
import { FitBox, FitDialog } from "../components/FitBox";
import { TheoryButton, TheoryCard } from "../components/GameTheory";
import { useRoomBelow } from "../components/useRoomBelow";
import { createStarStore } from "../lib/gameStars";
import { emitPixel } from "../lib/pixelBus";
import { PixelFigure } from "../components/PixelBuddy";
import { BoltFigure, Dialogue } from "../quest/Dialogue";
import { Diploma } from "../quest/Diploma";
import { LevelPath, PrizeSlot, SealedFinale, StationCard } from "../quest/StationParts";
import { MAX_CELLS, MAX_OHMS, solve, type Block, type Setup } from "./circuit";
import { CircuitBoard } from "./CircuitBoard";
import { CHAPTERS, checkCircuit, checkProgram, ITEMS, SHORT_TEXT, SPARK_INTRO, SPARK_LEVELS, SPARK_OUTRO, SPARK_START, startSetup, type Chapter, type Show } from "./data";
import { ProgramBlocks } from "./ProgramBlocks";

// «Искра: почини робота»: the course page with the chapters, a chapter with its levels and one level —
// join the circuit on the table (and from the fifth chapter on write a program of blocks), then check it.

export const sparkStars = createStarStore("wdt:spark", "spark", () => SPARK_LEVELS.map((l) => l.id));

const TICK_MS = 800;
type Stars = Record<string, number>;
const FINALE = CHAPTERS[CHAPTERS.length - 1];
const REPAIRS = CHAPTERS.filter((c) => c !== FINALE);
const chapterDone = (stars: Stars, c: Chapter) => c.levels.every((l) => (stars[l.id] ?? 0) > 0);
const levelOpen = (stars: Stars, i: number) => i === 0 || (stars[SPARK_LEVELS[i - 1].id] ?? 0) > 0;
const chapterOpen = (stars: Stars, c: Chapter) => levelOpen(stars, SPARK_LEVELS.indexOf(c.levels[0]));

function StarRow({ n, size = "h-6 w-6" }: { n: number; size?: string }) {
  return (
    <span className="inline-flex gap-0.5">
      {[1, 2, 3].map((k) => (
        <Star key={k} className={`${size} ${k <= n ? "text-amber-400" : "text-slate-300"}`} fill="currentColor" strokeWidth={1.5} />
      ))}
    </span>
  );
}

function Locked({ text }: { text: string }) {
  return (
    <div className="mx-auto max-w-md rounded-3xl bg-white/90 p-8 text-center">
      <p className="mb-4 text-5xl">🔒</p>
      <p className="mb-4 font-bold text-slate-600">{text}</p>
      <Link to="/spark" className="font-bold text-violet-600">
        К чертежам Болтика →
      </Link>
    </div>
  );
}

export function SparkHome() {
  const save = sparkStars.use();
  const asked = useLocation().state as { outro?: boolean } | null;
  const [screen, setScreen] = useState<"story" | "rules" | "outro" | "diploma" | null>(() => (asked?.outro ? "outro" : save.intro ? null : "story"));
  const total = SPARK_LEVELS.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const title = <h1 className="mb-6 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl dark:text-slate-100">Искра: почини робота</h1>;

  if (screen === "story" || screen === "outro")
    return (
      <div className="py-4">
        {title}
        <Dialogue
          key={screen}
          lines={screen === "story" ? SPARK_INTRO : SPARK_OUTRO}
          doneLabel={screen === "story" ? "Спасём Болтика!" : "Ура!"}
          onDone={() => setScreen(screen === "story" ? "rules" : "diploma")}
        />
      </div>
    );
  if (screen === "rules")
    return (
      <div>
        {title}
        <TheoryCard
          theory={SPARK_START}
          doneLabel="Понятно, чиним!"
          onDone={() => {
            sparkStars.markIntro();
            setScreen(null);
          }}
        />
      </div>
    );
  if (screen === "diploma")
    return (
      <div className="py-4">
        <Diploma
          title="Инженер-робототехник"
          text="за спасение робота Болтика: теперь у него снова горят глаза, звучит голос и крутятся колёса. Этот человек знает, куда бежит ток, и умеет управлять им с помощью программы!"
          stars={total}
          total={SPARK_LEVELS.length * 3}
          note="👀 Глаза · 🔊 Голос · 🛞 Колёса · ⚡ Нервы · 🧠 Мозг"
        />
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setScreen(null)} className="rounded-full px-4 py-2 font-bold text-violet-600">
            К чертежам Болтика →
          </button>
        </div>
      </div>
    );

  const finaleOpen = chapterOpen(save.stars, FINALE);
  const alive = chapterDone(save.stars, FINALE);
  const repaired = REPAIRS.filter((c) => chapterDone(save.stars, c)).length;
  const slot = (c: Chapter, size?: string) => (
    <PrizeSlot key={c.id} color="#0f766e" got={chapterDone(save.stars, c)} size={size}>
      {c.emoji}
    </PrizeSlot>
  );
  return (
    <div>
      <BannerFrame>
        <div className="flex items-center justify-center gap-5 px-6 py-5 text-white sm:gap-8 sm:py-7">
          {/* Bolt gets his colours back with every repaired part */}
          <span className="shrink-0 transition" style={{ filter: alive ? undefined : `grayscale(${1 - repaired / 6}) brightness(${0.55 + repaired * 0.08})` }}>
            <BoltFigure className="w-20 sm:w-28" />
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-violet-100">Электричество и роботы</p>
            <h1 className="text-3xl font-extrabold leading-tight sm:text-5xl">Искра: почини робота</h1>
            <p className="mt-2 text-sm font-semibold text-violet-100 sm:text-base">{alive ? "Болтик снова в строю! Спасибо тебе." : "Соединяй провода, подбирай напряжение и оживи Болтика."}</p>
          </div>
        </div>
      </BannerFrame>
      <div className="mb-6 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          🔧 Починено: {repaired} из {REPAIRS.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {total} из {SPARK_LEVELS.length * 3}
        </span>
        <button type="button" onClick={() => setScreen("rules")} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-4 py-2 text-amber-800 shadow-sm hover:bg-amber-200">
          <ShieldAlert className="h-4 w-4" strokeWidth={2.2} /> Правила и безопасность
        </button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        {REPAIRS.map((c, i) => (
          // three cards in the first row and two in the second
          <div key={c.id} className={`grid ${i < 3 ? "lg:col-span-2" : "lg:col-span-3"}`}>
            <StationCard
              to={`/spark/${c.id}`}
              emoji={c.emoji}
              kicker={`Глава ${c.id}`}
              name={c.name}
              text={chapterDone(save.stars, c) ? c.done : c.about}
              prize={slot(c)}
              lock={chapterOpen(save.stars, c) ? null : `Сначала почини: ${CHAPTERS[i - 1].name.toLowerCase()}`}
              passed={c.levels.filter((l) => (save.stars[l.id] ?? 0) > 0).length}
              total={c.levels.length}
            />
          </div>
        ))}
        <SealedFinale
          className="sm:col-span-2 lg:col-span-6"
          to={`/spark/${FINALE.id}`}
          open={finaleOpen}
          kicker={FINALE.name}
          icon={alive ? "🤖" : finaleOpen ? "🔓" : "🔒"}
          left={REPAIRS.slice(0, 2).map((c) => slot(c, "h-9 w-9"))}
          right={REPAIRS.slice(2).map((c) => slot(c, "h-9 w-9"))}
          text={alive ? "Болтик ожил! Нажми, чтобы собрать его ещё раз или увидеть диплом." : finaleOpen ? "Всё починено! Нажми — и оживи Болтика." : "Болтик проснётся, когда все пять частей будут починены."}
        />
      </div>
      <div className="mt-8 flex justify-center">
        <button type="button" onClick={() => setScreen("story")} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-slate-400 hover:text-violet-600">
          <span className="pixel-bot quest-bot inline-block h-6" data-mood="wink">
            <PixelFigure />
          </span>
          Посмотреть начало истории ещё раз
        </button>
      </div>
    </div>
  );
}

function ChapterPage({ chapter }: { chapter: Chapter }) {
  const save = sparkStars.use();
  const [theory, setTheory] = useState(() => chapter.levels.every((l) => !(save.stars[l.id] > 0)));
  const finale = chapter === FINALE;
  if (!save.intro) return <Navigate to="/spark" replace />;
  if (!chapterOpen(save.stars, chapter)) return <Locked text="Эта часть пока закрыта. Сначала почини предыдущую!" />;
  const done = chapterDone(save.stars, chapter);
  return (
    <div>
      <div className="mb-8 text-center">
        <p className="text-5xl">{chapter.emoji}</p>
        <p className="mt-2 text-sm font-extrabold uppercase tracking-wide text-violet-500">{finale ? "Финал" : `Глава ${chapter.id}`}</p>
        <h1 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">{chapter.name}</h1>
      </div>
      {theory ? (
        <TheoryCard theory={chapter.theory} onDone={() => setTheory(false)} doneLabel="Понятно, к уровням!" />
      ) : (
        <>
          <div className="-mt-4 mb-6 flex justify-center">
            <TheoryButton onClick={() => setTheory(true)} />
          </div>
          {done && (
            <div className="mx-auto mb-6 max-w-md rounded-2xl bg-emerald-50 p-3 text-center font-bold text-emerald-700">
              {chapter.done}{" "}
              {finale ? (
                <Link to="/spark" state={{ outro: true }} className="underline">
                  Финал и диплом →
                </Link>
              ) : (
                "Можно перепройти уровни и собрать все звёзды."
              )}
            </div>
          )}
          <LevelPath
            levels={chapter.levels.map((l) => ({
              id: l.id,
              title: l.title,
              boss: l.boss,
              open: levelOpen(save.stars, SPARK_LEVELS.indexOf(l)),
              stars: save.stars[l.id] ?? 0,
              to: `/spark/${l.id}`,
            }))}
          />
        </>
      )}
    </div>
  );
}

/** "/spark/2" is a chapter, "/spark/2-1" — a level. Each gets a fresh screen. */
export function SparkLevelPage() {
  const { level } = useParams();
  const chapter = CHAPTERS.find((c) => String(c.id) === level);
  return chapter ? <ChapterPage key={level} chapter={chapter} /> : <LevelScreen key={level} id={level ?? ""} />;
}

const BOX = "rounded-xl border border-[#e6e7ee] bg-white p-4 shadow-sm low:p-2.5";
const LABEL = "mb-2 text-sm font-extrabold uppercase tracking-wide text-slate-500";
const ROUND = "flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-white disabled:opacity-30";

function LevelScreen({ id }: { id: string }) {
  const navigate = useNavigate();
  const side = useRoomBelow<HTMLDivElement>(20);
  const save = sparkStars.use();
  const index = SPARK_LEVELS.findIndex((l) => l.id === id);
  const level = SPARK_LEVELS[index];
  const chapter = CHAPTERS.find((c) => c.levels.includes(level));
  const [setup, setSetup] = useState<Setup | null>(() => (level ? startSetup(level) : null));
  const [program, setProgram] = useState<Block[]>([]);
  const [play, setPlay] = useState<{ show: Show; t: number } | null>(null);
  const [message, setMessage] = useState<{ bad: boolean; text: string } | null>(null);
  const [hint, setHint] = useState(false);
  const [hintUsed, setHintUsed] = useState(false);
  const [theory, setTheory] = useState(false);
  const [won, setWon] = useState<number | null>(null);
  const burned = useRef(false); // something burnt or a battery was shorted on this try

  const tick = play?.show.ticks[play.t];
  const now = setup && tick ? { ...setup, closed: { ...setup.closed, ...tick.set } } : setup;
  const live = level && now ? solve(level.parts, now, ITEMS, tick?.pins) : null;
  const burnt = !!live && (live.short || Object.values(live.parts).some((p) => p.state === "burnt"));
  useEffect(() => {
    if (burnt) burned.current = true;
  }, [burnt]);

  function finish() {
    const stars = 1 + (burned.current ? 0 : 1) + (hintUsed ? 0 : 1);
    sparkStars.finish(level.id, stars);
    emitPixel("complete");
    setWon(stars);
  }
  // the program is shown second by second, then the result is told
  useEffect(() => {
    if (!play) return;
    const t = setTimeout(() => {
      if (play.t < play.show.ticks.length - 1) return setPlay({ ...play, t: play.t + 1 });
      if (play.show.ok) finish();
      else {
        emitPixel("wrong");
        setMessage({ bad: true, text: play.show.msg });
      }
      setPlay(null);
    }, TICK_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play]);

  if (!level || !chapter || !setup || !now || !live) return <Locked text="Такого уровня нет." />;
  if (!save.intro) return <Navigate to="/spark" replace />;
  if (!levelOpen(save.stars, index)) return <Locked text="Этот уровень пока закрыт. Пройди предыдущий!" />;
  if (theory) return <TheoryCard theory={chapter.theory} onDone={() => setTheory(false)} doneLabel="Понятно, чиним дальше!" />;

  const change = (next: Partial<Setup>) => {
    setMessage(null);
    setSetup((s) => s && { ...s, ...next });
  };
  function check() {
    setMessage(null);
    if (level.show) {
      const show = checkProgram(level, setup!, program);
      if (show.ticks.length) return setPlay({ show, t: 0 });
      emitPixel("wrong");
      return setMessage({ bad: true, text: show.msg });
    }
    const v = checkCircuit(level, setup!);
    if (v.ok) return finish();
    emitPixel("wrong");
    if (v.set) setSetup({ ...setup!, closed: { ...setup!.closed, ...v.set } }); // show the case that does not work
    setMessage({ bad: true, text: v.msg });
  }
  function restart() {
    setSetup(startSetup(level));
    setProgram([]);
    setPlay(null);
    setMessage(null);
    setWon(null);
    burned.current = false;
  }

  const next = SPARK_LEVELS[index + 1];
  const last = chapter.levels[chapter.levels.length - 1] === level;
  const packs = level.parts.filter((p) => p.kind === "battery" && p.adjust);
  const sliders = level.parts.filter((p) => p.kind === "resistor" && p.adjust);
  const slot = level.parts.find((p) => p.kind === "slot");
  const led = level.parts.find((p) => p.kind === "led");
  const amps = led ? live.parts[led.id].amps : 0;
  const text = message?.text ?? (live.short ? SHORT_TEXT : burnt ? "Ой, сгорело! Току слишком много. Исправь цепь — деталь заменится сама." : level.intro);
  const bad = message?.bad || burnt;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 low:mb-1.5 low:items-center">
        <div className="low:flex low:flex-row-reverse low:items-baseline low:gap-3">
          <p className="text-sm font-extrabold uppercase tracking-wide text-violet-500">
            {chapter.emoji} {chapter.name} · уровень {chapter.levels.indexOf(level) + 1} из {chapter.levels.length}
          </p>
          <h1 className="text-2xl font-extrabold text-slate-800 sm:text-3xl low:!text-xl dark:text-slate-100">
            {level.boss && "👑 "}
            {level.title}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StarRow n={save.stars[level.id] ?? 0} />
          <button type="button" onClick={() => setTheory(true)} className="inline-flex items-center gap-1.5 rounded-full border-2 border-violet-200 bg-white px-4 py-1.5 text-sm font-extrabold text-violet-600 low:py-0.5 hover:border-violet-400">
            <BookOpen className="h-4 w-4" strokeWidth={2.4} /> Теория
          </button>
        </div>
      </div>

      <div className="mb-5 flex items-end gap-3 low:mb-2.5">
        <span className="pixel-bot quest-bot block !w-14 shrink-0 sm:!w-16 low:!w-10" data-mood={bad ? "sad" : "happy"}>
          <PixelFigure />
        </span>
        <div role="status" className={`flex-1 rounded-3xl rounded-bl-md border px-4 py-3 font-semibold low:py-1.5 ${bad ? "border-rose-200 bg-rose-50 text-rose-800" : "border-violet-200 bg-violet-50 text-slate-700"}`}>
          {text}
          {hint && (
            <p className="mt-2 flex items-start gap-2 text-sm text-amber-800">
              <Lightbulb className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2} /> {level.hint}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] low:!grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] low:gap-4">
        <div>
          <CircuitBoard
            parts={level.parts}
            items={ITEMS}
            setup={now}
            live={live}
            locked={!!play || won !== null}
            onConnect={(a, b) => {
              if (setup.wires.some((w) => !w.broken && ((w.a === a && w.b === b) || (w.a === b && w.b === a)))) return;
              change({ wires: [...setup.wires, { a, b }] });
            }}
            onCut={(w) => change({ wires: setup.wires.filter((x) => x !== w) })}
            onPress={(pid, v) => change({ closed: { ...setup.closed, [pid]: v } })}
          />
          <p className="mt-3 text-center text-sm font-semibold text-slate-400 low:mt-1.5">Веди от точки к точке — появится провод. Нажми на провод, чтобы убрать его.</p>
        </div>

        <div ref={side.ref} className="self-start">
          <FitBox room={side.room} min={0.55} className="flex flex-col gap-4 overflow-y-auto low:gap-2.5">
            {slot && (
              <div className={BOX}>
                <p className={LABEL}>Что положить в пустое место?</p>
                <div className="flex flex-col gap-2">
                  {(level.tray ?? []).map((t) => {
                    const item = ITEMS.find((i) => i.id === t)!;
                    const here = setup.items[slot.id] === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        aria-pressed={here}
                        onClick={() => change({ items: { ...setup.items, [slot.id]: here ? null : t } })}
                        className={`flex items-center gap-3 rounded-xl border-2 px-3 py-1.5 text-left font-bold text-slate-700 ${here ? "border-violet-500 bg-violet-50" : "border-slate-200 hover:border-violet-300"}`}
                      >
                        <span className="text-3xl">{item.emoji}</span> {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {(packs.length > 0 || sliders.length > 0) && (
              <div className={`${BOX} space-y-3`}>
                {packs.map((p) => {
                  const n = setup.cells[p.id];
                  const set = (v: number) => change({ cells: { ...setup.cells, [p.id]: v } });
                  return (
                    <div key={p.id} className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-extrabold text-slate-700">🔋 {p.name.charAt(0).toUpperCase() + p.name.slice(1)}</p>
                      <div className="flex items-center gap-2">
                        <button type="button" className={ROUND} disabled={n <= 1} onClick={() => set(n - 1)} aria-label={`Убрать: ${p.name}`}>
                          <Minus className="h-4 w-4" strokeWidth={3} />
                        </button>
                        <span className="w-16 text-center text-lg font-black tabular-nums text-slate-800">{n * 3} В</span>
                        <button type="button" className={ROUND} disabled={n >= MAX_CELLS} onClick={() => set(n + 1)} aria-label={`Добавить: ${p.name}`}>
                          <Plus className="h-4 w-4" strokeWidth={3} />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {sliders.map((p) => (
                  <div key={p.id}>
                    <label htmlFor={`r-${p.id}`} className="flex justify-between font-extrabold text-slate-700">
                      Сопротивление <span className="tabular-nums">{setup.ohms[p.id]}</span>
                    </label>
                    <input id={`r-${p.id}`} type="range" min={0} max={MAX_OHMS} step={1} value={setup.ohms[p.id]} disabled={!!play} onChange={(e) => change({ ohms: { ...setup.ohms, [p.id]: Number(e.target.value) } })} className="w-full accent-violet-600" />
                    {led && (
                      // how much current the LED gets: too little, right, too much
                      <div className="mt-1">
                        <div className="relative flex h-4 overflow-hidden rounded-full" aria-hidden="true">
                          <span className="w-[34%] bg-[#facc15]" />
                          <span className="w-[32%] bg-[#22c55e]" />
                          <span className="flex-1 bg-[#ef4444]" />
                          <span className="absolute top-0 h-full w-1.5 rounded bg-[#0f172a] transition-[left]" style={{ left: `${Math.min(97, (amps / 2.5) * 100)}%` }} />
                        </div>
                        <p className="mt-1 text-sm font-semibold text-slate-500">Ток: {amps < 0.05 ? "не идёт" : amps < 0.85 ? "мало" : amps <= 1.65 ? "в самый раз" : "слишком много!"}</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            {level.show && (
              <div className={BOX}>
                <p className={LABEL}>Что должно получиться</p>
                <div className="space-y-1.5">
                  {level.show.press && <Timeline name="кнопка" row={level.show.press} now={play?.t} on="bg-[#dc2626]" />}
                  {Object.entries(level.show.ticks).map(([pid, row]) => (
                    <Timeline key={pid} name={level.parts.find((p) => p.id === pid)!.name} row={row} now={play?.t} on="bg-[#facc15]" />
                  ))}
                </div>
                <p className={`${LABEL} mt-4 low:mt-2.5`}>Программа</p>
                <ProgramBlocks
                  program={program}
                  onChange={(p) => {
                    setProgram(p);
                    setMessage(null);
                  }}
                  outs={level.show.outs}
                  withIf={!!level.show.press}
                  locked={!!play}
                />
              </div>
            )}
            <div className={`${BOX} flex flex-wrap gap-2`}>
              <button type="button" onClick={check} disabled={!!play} className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-2.5 font-extrabold text-white shadow disabled:opacity-40">
                {level.show ? <Play className="h-4 w-4" fill="currentColor" strokeWidth={2} /> : <Check className="h-5 w-5" strokeWidth={3} />}
                {level.show ? "Запустить" : "Проверить"}
              </button>
              <button type="button" onClick={restart} className="inline-flex items-center gap-1.5 rounded-full border-2 border-slate-200 px-4 py-2 font-bold text-slate-600">
                <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> Сначала
              </button>
              <button
                type="button"
                onClick={() => {
                  setHint(true);
                  setHintUsed(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-bold text-amber-600 hover:bg-amber-50"
              >
                <Lightbulb className="h-4 w-4" strokeWidth={2.2} /> Подсказка
              </button>
            </div>
          </FitBox>
        </div>
      </div>

      {won !== null && (
        <FitDialog>
          <p className="text-sm font-extrabold uppercase tracking-wide text-emerald-500">Работает!</p>
          <div className="my-3 flex justify-center">
            <StarRow n={won} size="h-14 w-14" />
          </div>
          <ul className="mb-4 space-y-1 text-left text-sm font-semibold text-slate-600">
            <li>⭐ {level.show ? "Программа и цепь работают" : "Цепь работает"}</li>
            <li className={burned.current ? "text-slate-400" : ""}>{burned.current ? "☆" : "⭐"} Ничего не сгорело</li>
            <li className={hintUsed ? "text-slate-400" : ""}>{hintUsed ? "☆" : "⭐"} Без подсказки</li>
          </ul>
          {last && <p className="mb-4 rounded-2xl bg-amber-50 p-3 font-extrabold text-amber-700">{chapter.emoji} {chapter.done}</p>}
          <div className="flex flex-wrap justify-center gap-2">
            <button
              type="button"
              onClick={() => {
                restart();
                setHint(false);
                setHintUsed(false);
              }}
              className="rounded-full border-2 border-slate-200 px-5 py-2.5 font-bold text-slate-600"
            >
              Ещё раз
            </button>
            <button type="button" onClick={() => (!next ? navigate("/spark", { state: { outro: true } }) : navigate(last ? "/spark" : `/spark/${next.id}`))} className="rounded-lg bg-[#4d16c9] px-6 py-2.5 font-extrabold text-white shadow hover:bg-[#4514b5]">
              {!next ? "Болтик, проснись! →" : last ? "К чертежам Болтика →" : "Следующий уровень →"}
            </button>
          </div>
        </FitDialog>
      )}
    </div>
  );
}

/** The seconds of a part: lit squares — it works. */
function Timeline({ name, row, now, on }: { name: string; row: (0 | 1)[]; now?: number; on: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="w-28 shrink-0 text-sm font-bold text-slate-600">{name}</span>
      <span className="flex gap-1" role="img" aria-label={row.map((v, i) => `секунда ${i + 1}: ${v ? "да" : "нет"}`).join(", ")}>
        {row.map((v, i) => (
          <span key={i} className={`h-6 w-6 rounded-md border-2 ${v ? on : "bg-[#334155]"} ${now === i ? "border-[#7c3aed] ring-2 ring-[#7c3aed]" : "border-transparent"}`} />
        ))}
      </span>
    </div>
  );
}
