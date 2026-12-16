import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Power, RotateCcw, Star } from "lucide-react";
import { PixelFigure } from "../components/PixelBuddy";
import { getAdminSession, useAccount } from "../lib/cloud";
import { HUB_URL } from "../lib/cloudConfig";
import { keepBest, ZERO_KEY } from "./store";

// «Привет, Пиксель!»: an animated story about how the robot appeared. It happens before «Тайна станции»
// (there he wakes up on the sleeping station), so it must not tell what comes next.

const MAIN = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#4d16c9] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#4514b5] disabled:opacity-40";
const SECOND = "inline-flex items-center justify-center gap-2 rounded-lg border-2 border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:border-indigo-200 disabled:opacity-40";

const ROBOT = [
  "......p......",
  "......m......",
  "..vvvvvvvvv..",
  ".vvvvvvvvvvv.",
  ".vsssssssssv.",
  "mvsscssscssvm",
  "mvsscssscssvm",
  ".vsssssssssv.",
  ".vvvvvvvvvvv.",
  ".....mmm.....",
  ".m.vvvvvvv.m.",
  ".m.vgvyvpv.m.",
  ".v.vvvvvvv.v.",
  "...vvvvvvv...",
  "....m...m....",
  "...vv...vv...",
];
const INK: Record<string, string> = { v: "#7c6cf2", m: "#c7d2fe", s: "#0f172a", c: "#67e8f9", p: "#f472b6", g: "#34d399", y: "#fbbf24" };

/** The robot made of squares: they fly together from all sides. */
function Squares({ fly }: { fly?: boolean }) {
  const cells = useMemo(
    () =>
      ROBOT.flatMap((row, y) =>
        [...row].flatMap((c, x) => (c === "." ? [] : [{ x, y, c, dx: (Math.random() - 0.5) * 900, dy: (Math.random() - 0.5) * 500, turn: Math.random() * 720 - 360, wait: Math.random() * 1.4 }])),
      ),
    [],
  );
  return (
    <svg viewBox="0 0 130 160" className="h-full overflow-visible" aria-hidden="true">
      {cells.map((p) => (
        <rect
          key={`${p.x}-${p.y}`}
          x={p.x * 10}
          y={p.y * 10}
          width="10.2"
          height="10.2"
          fill={INK[p.c]}
          className={fly ? "story-fly" : undefined}
          style={fly ? ({ "--dx": `${p.dx}px`, "--dy": `${p.dy}px`, "--turn": `${p.turn}deg`, animationDelay: `${p.wait}s` } as React.CSSProperties) : undefined}
        />
      ))}
    </svg>
  );
}

function Pixel({ mood, act = "" }: { mood: string; act?: string }) {
  return (
    <span className={`pixel-bot quest-bot story-pixel block h-full ${act}`} data-mood={mood}>
      <PixelFigure />
    </span>
  );
}

function Say({ children }: { children: ReactNode }) {
  return (
    <span key={String(children)} className="story-say" role="status">
      {children}
    </span>
  );
}

/** Text that types itself; a reader that does not want motion (or a screen reader) gets it at once. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(() => (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? text.length : 0));
  useEffect(() => {
    if (n >= text.length) return;
    const t = setTimeout(() => setN(n + 1), /[.!?]/.test(text[n - 1] ?? "") ? 260 : 26);
    return () => clearTimeout(t);
  }, [n, text]);
  return (
    <p className="relative text-lg leading-relaxed text-slate-700 sm:text-xl" onClick={() => setN(text.length)}>
      <span className="sr-only">{text}</span>
      {/* the hidden rest keeps the height, so the buttons do not move */}
      <span aria-hidden="true">
        {text.slice(0, n)}
        <span className="opacity-0">{text.slice(n)}</span>
      </span>
    </p>
  );
}

const CHIP = "rounded-lg border-2 border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 hover:border-[#c4b5fd]";

// ── scenes: each draws the stage and, under the text, its own buttons ──
type Scene = { text: string; title: string; View: (p: { done: () => void }) => { stage: ReactNode; play?: ReactNode }; must?: boolean };

const SCENES: Scene[] = [
  {
    title: "Точка",
    text: "Сначала была одна маленькая светящаяся точка. Такие точки называют пикселями. Из них сложено всё, что ты видишь на экране: буквы, картинки и игры.",
    View: function Dot() {
      const [dots, setDots] = useState<{ x: number; y: number; c: string }[]>([]);
      const add = () =>
        setDots((d) => [...d, ...Array.from({ length: 6 }, () => ({ x: 6 + Math.random() * 86, y: 8 + Math.random() * 80, c: Object.values(INK).filter((c) => c !== INK.s)[Math.floor(Math.random() * 6)] }))].slice(-90));
      return {
        stage: (
          <>
            {dots.map((d, i) => (
              <span key={i} className="story-dot" style={{ left: `${d.x}%`, top: `${d.y}%`, background: d.c }} />
            ))}
            <button type="button" onClick={add} aria-label="Добавить пикселей" className="story-first-dot" />
          </>
        ),
        play: <span className="text-sm text-slate-500">{dots.length ? `Пикселей: ${dots.length + 1}` : "Нажми на точку."}</span>,
      };
    },
  },
  {
    title: "Мастерская",
    text: "Далеко в космосе, в мастерской на станции, Создательница собирала помощников. Однажды она взяла горсть пикселей и сложила из них робота.",
    View: () => ({ stage: <span className="story-center h-[78%]"><Squares fly /></span> }),
  },
  {
    title: "Имя",
    must: true,
    text: "Это был робот П-1. Но Создательница звала его проще — Пиксель. Он стоял тихо и ждал. Осталось только включить.",
    View: function Wake({ done }) {
      const [on, setOn] = useState(false);
      return {
        stage: on ? (
          <>
            <span className="story-flash" />
            <span className="story-center h-[70%]"><Pixel mood="surprised" act="act-jump" /></span>
            <Say>Ой! Здравствуйте! А где я?</Say>
          </>
        ) : (
          <span className="story-center h-[78%] opacity-40 grayscale"><Squares /></span>
        ),
        play: !on && (
          <button type="button" className={MAIN} onClick={() => { setOn(true); done(); }}>
            <Power className="h-4 w-4" strokeWidth={2.5} /> Включить Пикселя
          </button>
        ),
      };
    },
  },
  {
    title: "Первые шаги",
    must: true,
    text: "Пиксель очень старался, но всё время путал, где лево, а где право. Помоги ему дойти до звезды. Куда идти?",
    View: function Walk({ done }) {
      const [way, setWay] = useState<"left" | "right" | null>(null);
      const [there, setThere] = useState(false);
      useEffect(() => {
        if (!way) return;
        setThere(false);
        const t = setTimeout(() => { setThere(true); if (way === "right") done(); }, 1300);
        return () => clearTimeout(t);
      }, [way]);
      return {
        stage: (
          <>
            <Star className="absolute bottom-[14%] right-[6%] h-12 w-12 text-amber-300" fill="currentColor" strokeWidth={1.5} />
            <span className="story-walker h-[58%]" style={{ left: way === "right" ? "80%" : way === "left" ? "12%" : "46%" }}>
              <Pixel mood={there ? (way === "right" ? "happy" : "sad") : way ? "neutral" : "thinking"} act={way && !there ? "is-running" : there && way === "right" ? "act-dance" : ""} />
            </span>
            {there && <Say>{way === "right" ? "Ура! Запомнил: право — вот тут!" : "Ой, тут стена. Попробуем в другую сторону?"}</Say>}
          </>
        ),
        play: !(there && way === "right") && (
          <>
            <button type="button" className={CHIP} disabled={!!way && !there} onClick={() => setWay("left")}>← Налево</button>
            <button type="button" className={CHIP} disabled={!!way && !there} onClick={() => setWay("right")}>Направо →</button>
          </>
        ),
      };
    },
  },
  {
    title: "Фокусы",
    text: "Когда Пиксель научился ходить, он придумал три фокуса. Создательница смеялась каждый раз. Выбери любой, он покажет!",
    View: function Tricks() {
      const [act, setAct] = useState<{ name: string; n: number }>({ name: "", n: 0 });
      useEffect(() => {
        if (!act.name) return;
        const t = setTimeout(() => setAct((a) => ({ ...a, name: "" })), 2100);
        return () => clearTimeout(t);
      }, [act.n]);
      return {
        stage: <span key={act.n} className="story-center h-[66%]"><Pixel mood={act.name ? "silly" : "happy"} act={act.name} /></span>,
        play: ([["act-jump", "Прыжок"], ["act-dance", "Танец"], ["act-spin", "Кувырок"]] as const).map(([name, title]) => (
          <button key={name} type="button" className={CHIP} onClick={() => setAct({ name, n: act.n + 1 })}>{title}</button>
        )),
      };
    },
  },
  {
    title: "Чувства",
    text: "Пиксель хоть и робот, но умеет радоваться, грустить и удивляться. Всё видно на его лице-экране. Посмотри сам.",
    View: function Moods() {
      const moods = [
        ["happy", "Радость", "У меня всё получилось!"],
        ["surprised", "Удивление", "Ух ты! А так можно?"],
        ["thinking", "Раздумье", "Хм… Надо подумать."],
        ["sad", "Грусть", "Ошибка… Ничего, исправим."],
        ["love", "Дружба", "Хорошо, что ты здесь!"],
      ];
      const [m, setM] = useState(0);
      return {
        stage: <><span className="story-center h-[66%]"><Pixel mood={moods[m][0]} /></span><Say>{moods[m][2]}</Say></>,
        play: moods.map(([id, title], i) => (
          <button key={id} type="button" aria-pressed={i === m} className={`${CHIP} ${i === m ? "!border-[#4d16c9]" : ""}`} onClick={() => setM(i)}>{title}</button>
        )),
      };
    },
  },
  {
    title: "Знакомство",
    text: "А теперь Пиксель хочет познакомиться с тобой. Как тебя зовут?",
    View: function Hello() {
      const [name, setName] = useState("");
      const [said, setSaid] = useState("");
      return {
        stage: <><span className="story-center h-[66%]"><Pixel mood={said ? "love" : "wink"} act={said ? "act-jump" : ""} /></span><Say>{said ? `Рад знакомству, ${said}! Давай дружить.` : "Привет! Я Пиксель. А ты?"}</Say></>,
        play: (
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); setSaid(name.trim()); }}>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoComplete="off" aria-label="Твоё имя" placeholder="Твоё имя" className="w-44 rounded-lg border-2 border-slate-200 bg-white px-3 py-2 text-base text-slate-800 outline-none focus:border-[#4d16c9]" />
            <button type="submit" className={MAIN} disabled={!name.trim()}>Познакомиться</button>
            <span className="basis-full text-sm text-slate-500">Имя нигде не сохраняется: его увидишь только ты.</span>
          </form>
        ),
      };
    },
  },
  {
    title: "Что дальше",
    text: "Теперь вы друзья! Пиксель мечтает стать программистом и ищет напарника. Что случилось на станции потом, ты узнаешь на первой ступени. А начать можно прямо сейчас.",
    View: function End() {
      const account = useAccount();
      return {
        stage: <><span className="story-center h-[70%]"><Pixel mood="happy" act="act-dance" /></span><Say>Ну что, пойдём?</Say></>,
        play: (
          <>
            <Link to="/typing" className={MAIN}>Печатать быстрее Пикселя</Link>
            <Link to="/internet" className={SECOND}>Узнать, как появился интернет</Link>
            {!account && !getAdminSession() && <a href={`${HUB_URL}#login`} className={SECOND}>Создать аккаунт</a>}
          </>
        ),
      };
    },
  },
];

const STARS = Array.from({ length: 46 }, (_, i) => ({ x: (i * 37.7) % 100, y: (i * 61.3) % 88, s: 1 + (i % 3), d: (i % 7) * 0.5 }));

function SceneView({ scene, onNext, onBack, onRestart, last }: { scene: Scene; onNext: () => void; onBack: (() => void) | null; onRestart: () => void; last: boolean }) {
  const [ok, setOk] = useState(!scene.must);
  const { stage, play } = scene.View({ done: () => setOk(true) });
  return (
    <>
      <div className="story-stage animate-fade-in">
        {STARS.map((s, i) => (
          <span key={i} className="story-star" style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `${s.d}s` }} />
        ))}
        <span className="story-floor" />
        {stage}
      </div>
      <div className="p-5 sm:p-7">
        <Typed text={scene.text} />
        <div className="mt-4 flex min-h-[3rem] flex-wrap items-center gap-2.5">{play}</div>
        <div className="mt-5 flex justify-between gap-3 border-t border-slate-200 pt-5">
          <button type="button" className={SECOND} disabled={!onBack} onClick={() => onBack?.()}><ArrowLeft className="h-4 w-4" strokeWidth={2} />Назад</button>
          {last ? (
            <button type="button" className={SECOND} onClick={onRestart}><RotateCcw className="h-4 w-4" strokeWidth={2} />Сначала</button>
          ) : (
            <button type="button" className={MAIN} disabled={!ok} onClick={onNext}>Дальше<ArrowRight className="h-4 w-4" strokeWidth={2} /></button>
          )}
        </div>
      </div>
    </>
  );
}

export function PixelStory() {
  const [at, setAt] = useState(0);
  function go(n: number) {
    setAt(n);
    keepBest(ZERO_KEY, { hello: n });
  }
  return (
    <div className="mx-auto max-w-4xl">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-extrabold text-slate-800 sm:text-4xl">Привет, Пиксель!</h1>
        <p className="text-sm font-bold text-slate-500">{at + 1} из {SCENES.length}: {SCENES[at].title}</p>
      </div>
      <div className="mb-4 flex gap-1.5" aria-hidden="true">
        {SCENES.map((s, i) => (
          <span key={s.title} className={`h-1.5 flex-1 rounded-full ${i <= at ? "bg-[#4d16c9] dark:bg-violet-400" : "bg-slate-300"}`} />
        ))}
      </div>
      <div className="overflow-hidden rounded-2xl border border-[#e6e7ee] bg-white shadow-sm dark:border-slate-800">
        <SceneView key={at} scene={SCENES[at]} last={at === SCENES.length - 1} onNext={() => go(at + 1)} onBack={at ? () => go(at - 1) : null} onRestart={() => go(0)} />
      </div>
    </div>
  );
}
