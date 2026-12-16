import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { Flag, Gauge, RotateCcw, Star, Target, Timer } from "lucide-react";
import { PixelFigure } from "../components/PixelBuddy";
import { ROWS } from "../keys/data";
import { loadItem, saveItem } from "../lib/storage";
import { keepBest, readNumbers, TYPING_KEY } from "./store";
import { findLevel, FINGER_NAME, FINGER_OF, isRight, LEVELS, pressFor, result, starsOf, type Lang } from "./typing";

// «Быстрые пальцы»: typing speed. The text does not go further until the right key is pressed;
// Pixel runs beside the student at the speed that gives the third star.

const LANG_KEY = "typing-lang"; // a view preference, not part of the progress
const CARD = "rounded-2xl border border-[#e6e7ee] bg-white shadow-sm dark:border-slate-800";
const MAIN = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#4d16c9] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#4514b5]";
const SECOND = "inline-flex items-center justify-center gap-2 rounded-lg border-2 border-slate-200 px-5 py-2 text-sm font-bold text-slate-600 hover:border-indigo-200";

const COLOR: Record<string, string> = {
  pinkyL: "#fda4af", ringL: "#fdba74", middleL: "#fde047", indexL: "#86efac",
  indexR: "#67e8f9", middleR: "#93c5fd", ringR: "#c4b5fd", pinkyR: "#f0abfc", thumb: "#cbd5e1",
};

function Stars({ n }: { n: number }) {
  return (
    <span className="inline-flex" role="img" aria-label={`Звёзд: ${n} из 3`}>
      {[1, 2, 3].map((i) => (
        <Star key={i} className={`h-5 w-5 ${i <= n ? "text-amber-400" : "text-slate-300"}`} fill={i <= n ? "currentColor" : "none"} strokeWidth={2} />
      ))}
    </span>
  );
}

export function TypingHome() {
  const [lang, setLang] = useState<Lang>(() => (loadItem(LANG_KEY) === "en" ? "en" : "ru"));
  const best = readNumbers(TYPING_KEY);
  return (
    <div>
      <h1 className="mb-2 text-3xl font-extrabold text-slate-800 sm:text-4xl">Быстрые пальцы</h1>
      <p className="mb-5 max-w-2xl text-slate-600">
        Учись печатать быстро и не глядя на клавиатуру. Начни со среднего ряда, потом добавляй остальные. Пиксель побежит рядом: обгони его — получишь третью звезду.
      </p>
      <div role="radiogroup" aria-label="Язык текста" className="mb-6 inline-flex gap-1 rounded-lg bg-[#e4e6ec] p-1 dark:bg-slate-800">
        {(["ru", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={lang === l}
            onClick={() => {
              setLang(l);
              saveItem(LANG_KEY, l);
            }}
            className={`rounded-md px-5 py-2 text-sm font-semibold ${lang === l ? "bg-white text-[#4d16c9] shadow-sm dark:bg-slate-950 dark:text-violet-300" : "text-slate-500"}`}
          >
            {l === "ru" ? "Русские буквы" : "Английские буквы"}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {LEVELS[lang].map((l, i) => (
          <Link key={l.id} to={`/typing/${l.id}`} className={`${CARD} group flex flex-col p-5 transition hover:-translate-y-0.5 hover:border-[#c4b5fd] hover:shadow-md`}>
            <span className="mb-3 flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#4d16c9] font-bold text-white">
                {l.seconds ? <Timer className="h-5 w-5" strokeWidth={2} /> : i + 1}
              </span>
              {!l.seconds && <Stars n={best[`${l.id}*`] ?? 0} />}
            </span>
            <span className="font-bold text-slate-800 group-hover:text-[#4d16c9]">{l.title}</span>
            <span className="mt-1 flex-1 text-sm text-slate-500">{l.note}</span>
            <span className="mt-3 text-xs font-bold text-slate-500">{best[l.id] ? `Рекорд: ${best[l.id]} знаков в минуту` : "Ещё не пройдено"}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Keyboard({ lang, next, wrong }: { lang: Lang; next: string | null; wrong: string | null }) {
  const press = next === null ? null : pressFor(lang, next);
  const finger = press ? FINGER_OF.get(press.code) : null;
  // Shift is held by the other hand
  const shift = press?.shift ? (finger?.endsWith("L") ? "ShiftRight" : "ShiftLeft") : null;
  return (
    <div className="hidden sm:block">
      <div aria-hidden="true" className="mx-auto max-w-3xl select-none rounded-2xl bg-slate-800 p-2.5">
        {[...ROWS.slice(2, 5), ROWS[5].filter((k) => k.code === "Space")].map((row, r) => (
          <div key={r} className={`mb-1.5 flex gap-1.5 last:mb-0 ${r === 3 ? "px-[22%]" : ""}`}>
            {row.map((k) => {
              const on = k.code === press?.code || k.code === shift;
              const f = FINGER_OF.get(k.code);
              const label = lang === "en" && k.latin ? k.latin : k.label;
              return (
                <span
                  key={k.code}
                  style={{ flexGrow: k.w ?? 1, flexBasis: 0, background: wrong === k.code ? "#f43f5e" : on ? "#fbbf24" : "#f1f5f9", borderColor: on ? "#d97706" : (f && COLOR[f]) || "#94a3b8", color: wrong === k.code ? "#fff" : "#1e293b" }}
                  className={`flex h-10 min-w-0 items-center justify-center rounded-md border-b-4 px-1 text-sm font-bold ${on ? "shadow-[0_0_14px_#fbbf24]" : ""}`}
                >
                  <span className="truncate">{label}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="mt-3 min-h-[1.5rem] text-center text-sm text-slate-500">
        {finger && (
          <>
            <span className="mr-2 inline-block h-3 w-3 rounded-full align-[-1px]" style={{ background: COLOR[finger] }} />
            Нажимает {FINGER_NAME[finger]}
            {shift && ", другой рукой держи Shift"}
          </>
        )}
      </p>
    </div>
  );
}

export function TypingLevelPage() {
  const { id } = useParams();
  const [round, setRound] = useState(0);
  if (!findLevel(id)) return <Navigate to="/typing" replace />;
  return <Race key={`${id}-${round}`} id={id!} again={() => setRound((r) => r + 1)} />;
}

function Race({ id, again }: { id: string; again: () => void }) {
  const { lang, level, next: nextLevel } = findLevel(id)!;
  const text = useMemo(() => level.text(), [level]);
  const words = useWords(text);
  const [pos, setPos] = useState(0);
  const [errors, setErrors] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [start, setStart] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [done, setDone] = useState<{ speed: number; accuracy: number; stars: number; record: boolean } | null>(null);
  const [focused, setFocused] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const againButton = useRef<HTMLButtonElement>(null);
  // the newest values for key presses that come faster than the page redraws
  const live = useRef({ pos: 0, errors: 0, start: 0, over: false });

  useEffect(() => input.current?.focus({ preventScroll: true }), []);

  function finish(at: number) {
    if (live.current.over) return;
    live.current.over = true;
    const r = result(live.current.pos, live.current.errors, level.seconds ? level.seconds * 1000 : at - live.current.start);
    const stars = starsOf(r.speed, r.accuracy, level.goal);
    const before = readNumbers(TYPING_KEY)[level.id] ?? 0;
    // a careless run does not become a record
    const counts = r.accuracy >= 80 && live.current.pos > 0;
    if (counts) keepBest(TYPING_KEY, { [level.id]: r.speed, ...(level.seconds ? {} : { [`${level.id}*`]: stars }) });
    setDone({ ...r, stars, record: counts && r.speed > before });
  }
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (start === null || done) return;
    const t = setInterval(() => {
      const at = performance.now();
      setNow(at);
      if (level.seconds && at - start >= level.seconds * 1000) finishRef.current(at);
    }, 100);
    return () => clearInterval(t);
  }, [start, done, level.seconds]);

  // the line being typed stays in sight
  useEffect(() => {
    if (box.current && cursor.current) box.current.scrollTop = cursor.current.offsetTop - box.current.clientHeight / 3;
  }, [pos]);
  useEffect(() => {
    if (done) againButton.current?.focus({ preventScroll: true });
  }, [done]);

  function press(ok: boolean, code: string | null) {
    const l = live.current;
    if (l.over) return;
    const at = performance.now();
    if (!l.start) {
      l.start = at;
      setStart(at);
      setNow(at);
    }
    if (ok) {
      l.pos++;
      setPos(l.pos);
      setWrong(null);
      if (l.pos >= text.length) finish(at);
    } else {
      l.errors++;
      setErrors(l.errors);
      setWrong(code ?? "?");
    }
  }

  const ms = start === null ? 0 : Math.max(0, now - start);
  const { speed, accuracy } = result(pos, errors, ms);
  const left = level.seconds ? Math.max(0, Math.ceil(level.seconds - ms / 1000)) : null;
  // in a time trial Pixel runs the record, otherwise the goal; the track is the text (or the distance of that run)
  const pace = level.seconds ? Math.max(readNumbers(TYPING_KEY)[level.id] ?? 0, level.goal) : level.goal;
  const track = level.seconds ? Math.max((pace * level.seconds) / 60, pos) : text.length;
  const me = Math.min(1, pos / track);
  const pixel = Math.min(1, (ms / 60000) * (pace / track));

  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-slate-800">{level.title}</h1>
        <div className="flex gap-4 text-sm font-bold text-slate-600">
          <span className="inline-flex items-center gap-1.5"><Gauge className="h-4 w-4 text-[#4d16c9] dark:text-violet-300" strokeWidth={2} />{ms > 1500 ? speed : "—"} зн/мин</span>
          <span className="inline-flex items-center gap-1.5"><Target className="h-4 w-4 text-[#4d16c9] dark:text-violet-300" strokeWidth={2} />{accuracy}%</span>
          {left !== null && <span className="inline-flex items-center gap-1.5"><Timer className="h-4 w-4 text-[#4d16c9] dark:text-violet-300" strokeWidth={2} />{left} с</span>}
        </div>
      </div>

      <div className={`${CARD} mb-4 px-5 py-4`} aria-hidden="true">
        {[
          { who: "Ты", at: me, body: <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-400 text-lg">🙂</span> },
          { who: "Пиксель", at: pixel, body: <span className={`pixel-bot quest-bot block h-11 ${start !== null && !done && pixel < 1 ? "is-running" : ""}`} data-mood={done ? (me >= 1 ? "happy" : "wink") : "neutral"}><PixelFigure /></span> },
        ].map((r) => (
          <div key={r.who} className="flex items-center gap-3 py-1">
            <span className="w-16 shrink-0 text-xs font-bold text-slate-500">{r.who}</span>
            <span className="relative h-11 flex-1 border-b-2 border-dashed border-slate-300">
              <span className="absolute bottom-0 transition-[left] duration-150 ease-linear" style={{ left: `calc((100% - 2.75rem) * ${r.at})` }}>{r.body}</span>
            </span>
            <Flag className="h-5 w-5 shrink-0 text-emerald-500" strokeWidth={2} />
          </div>
        ))}
      </div>

      {done ? (
        <div className={`${CARD} animate-fade-in p-6 text-center sm:p-8`} role="status">
          {!level.seconds && <div className="mb-3 flex justify-center"><Stars n={done.stars} /></div>}
          <h2 className="mb-1 text-2xl font-extrabold text-slate-800">{done.record ? "Новый рекорд!" : done.accuracy < 80 ? "Попробуй помедленнее" : "Готово!"}</h2>
          <p className="mb-4 text-slate-600">
            Скорость — <b>{done.speed}</b> знаков в минуту, точность — <b>{done.accuracy}%</b>.
          </p>
          <p className="mx-auto mb-6 max-w-md text-sm text-slate-500">
            {done.accuracy < 80
              ? "Ошибок многовато, поэтому рекорд не записан. Сначала точность, потом скорость."
              : level.seconds
                ? "Отдохни немного и попробуй ещё: после перерыва пальцы бегут быстрее."
                : done.stars === 3
                  ? "Ты обогнал Пикселя и почти не ошибался."
                  : done.stars === 2
                    ? `Точность отличная! Для третьей звезды нужна скорость ${level.goal} знаков в минуту.`
                    : "Для второй звезды ошибайся реже: нужна точность 90%."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button ref={againButton} type="button" onClick={again} className={nextLevel && done.stars >= 2 ? SECOND : MAIN}><RotateCcw className="h-4 w-4" strokeWidth={2} />Ещё раз</button>
            {nextLevel && <Link to={`/typing/${nextLevel.id}`} className={done.stars >= 2 ? MAIN : SECOND}>Дальше: {nextLevel.title}</Link>}
            <Link to="/typing" className={SECOND}>Все уровни</Link>
          </div>
        </div>
      ) : (
        <>
          <div className={`${CARD} relative mb-5 p-5 focus-within:ring-2 focus-within:ring-[#c4b5fd] sm:p-6`} onClick={() => input.current?.focus({ preventScroll: true })}>
            <div ref={box} className="relative max-h-[8.5rem] overflow-hidden font-mono text-2xl leading-[2.75rem] text-slate-400" lang={lang}>
              {/* the words wrap as a whole; the space stays with the word before it */}
              {words.map((w) => (
                <span key={w.at} className="inline-block whitespace-pre">
                  {[...w.text].map((ch, i) => {
                    const at = w.at + i;
                    const here = at === pos;
                    return (
                      <span
                        key={at}
                        ref={here ? cursor : undefined}
                        className={at < pos ? "text-emerald-600" : here ? (wrong ? "rounded bg-rose-500 text-white" : "rounded bg-[#4d16c9] text-white") : "text-slate-600"}
                      >
                        {here && wrong && ch === " " ? "␣" : ch}
                      </span>
                    );
                  })}
                </span>
              ))}
            </div>
            {/* catches the physical keyboard and the one on the phone's screen */}
            <input
              ref={input}
              value=""
              aria-label={`Печатай текст: ${text.slice(0, 300)}`}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onKeyDown={(e) => {
                if (e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1) return;
                e.preventDefault();
                if (e.repeat) return;
                press(isRight(lang, text[live.current.pos], e), e.code);
              }}
              onChange={(e) => {
                for (const ch of e.target.value) press(ch === text[live.current.pos], null);
              }}
              className="absolute inset-0 h-full w-full cursor-text opacity-0"
            />
            {!focused && <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-2xl bg-white/90 text-base font-bold text-[#4d16c9]">Нажми сюда, чтобы печатать</span>}
          </div>
          <p className="mb-4 text-center text-sm text-slate-500">{start === null ? "Время пойдёт с первой буквы. Смотри на экран, а не на руки." : wrong ? "Не та клавиша. Нажми подсвеченную." : " "}</p>
          <Keyboard lang={lang} next={text[pos] ?? null} wrong={wrong} />
          <p className="mt-2 text-center text-sm text-slate-500 sm:hidden">На телефоне можно попробовать, но учиться удобнее на настоящей клавиатуре.</p>
        </>
      )}
    </div>
  );
}

/** The text cut into words, each with the space after it and its place in the text. */
function useWords(text: string) {
  return useMemo(() => {
    let at = 0;
    return (text.match(/\S+\s?/g) ?? []).map((w) => {
      const word = { at, text: w };
      at += w.length;
      return word;
    });
  }, [text]);
}
