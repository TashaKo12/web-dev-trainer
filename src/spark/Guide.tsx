import { useEffect, useMemo, useState } from "react";
import { ChevronDown, Pause, Play, ShieldAlert } from "lucide-react";
import { useReadingPause, waitLabel } from "../components/readingPause";
import { solve, type Setup } from "./circuit";
import { CircuitBoard } from "./CircuitBoard";
import { CHAPTERS, ITEMS } from "./data";
import { afterAct, demoSetup, topicKey, TOPICS, type Demo, type Topic } from "./topics";

// The reference book: a topic unfolds into a short text, the steps and a looped show: the circuit joins itself.

const DRAW_MS = 1500;
const HAND_MS = 800;
/** Enough time to read the line. */
const holdMs = (say: string) => Math.max(1900, 900 + say.length * 55);

/** The show: step after step, round and round. The child only watches; it can be stopped to read in peace. */
function CircuitShow({ demo }: { demo: Demo }) {
  // the board before every step and after the last one
  const boards = useMemo(() => {
    const out: { setup: Setup; pins: Record<string, boolean> }[] = [{ setup: demoSetup(demo), pins: {} }];
    for (const act of demo.acts) {
      const last = out[out.length - 1];
      out.push({ setup: afterAct(last.setup, act), pins: act.pin ? { ...last.pins, [act.pin[0]]: act.pin[1] } : last.pins });
    }
    return out;
  }, [demo]);
  const slow = (i: number) => !!(demo.acts[i].wire || demo.acts[i].press);
  const [at, setAt] = useState(() => ({ i: 0, moving: slow(0), round: 0 }));
  const [paused, setPaused] = useState(false);
  const act = demo.acts[at.i];
  const arrived = () => setAt((s) => ({ ...s, moving: false }));
  const go = (i: number) => setAt((s) => ({ i, moving: slow(i), round: s.round + 1 }));

  useEffect(() => {
    if (paused) return;
    if (at.moving) {
      if (act.wire) return; // the wire tells when it has arrived
      const t = setTimeout(arrived, HAND_MS);
      return () => clearTimeout(t);
    }
    const last = at.i === demo.acts.length - 1;
    const t = setTimeout(() => go(last ? 0 : at.i + 1), holdMs(act.say) + (last ? 1200 : 0));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, paused]);

  const { setup, pins } = boards[at.moving ? at.i : at.i + 1];
  const live = solve(demo.parts, setup, ITEMS, pins);
  const cutNow = act.cut && boards[at.i].setup.wires.find((w) => !boards[at.i + 1].setup.wires.includes(w));
  return (
    <div>
      <p className="mb-2 flex min-h-[4.5rem] items-center rounded-2xl bg-violet-50 px-4 py-2 font-bold text-violet-800">{act.say}</p>
      <div className="pointer-events-none">
        <CircuitBoard
          parts={demo.parts}
          items={ITEMS}
          setup={setup}
          live={live}
          locked
          show={{ wire: at.moving ? act.wire : undefined, ms: DRAW_MS, onDone: arrived, hand: at.moving ? act.press?.[0] : undefined, cut: cutNow }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="flex gap-1.5" aria-label={`Шаг ${at.i + 1} из ${demo.acts.length}`} role="img">
          {demo.acts.map((_, k) => (
            <span key={k} className={`h-2 w-2 rounded-full ${k <= at.i ? "bg-violet-500" : "bg-slate-300"}`} />
          ))}
        </span>
        <button type="button" onClick={() => setPaused(!paused)} className="inline-flex shrink-0 items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-violet-600">
          {paused ? <Play className="h-4 w-4" fill="currentColor" strokeWidth={2} /> : <Pause className="h-4 w-4" fill="currentColor" strokeWidth={2} />}
          {paused ? "Продолжить" : "Пауза"}
        </button>
      </div>
    </div>
  );
}

/** One topic: the words on the left, the show on the right. */
function TopicBody({ topic }: { topic: Topic }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
      <div className="space-y-3 leading-relaxed text-slate-700">
        {topic.text.map((p) => (
          <p key={p}>{p}</p>
        ))}
        {topic.steps && (
          <div>
            <p className="mb-1 font-extrabold text-slate-800">Как соединять</p>
            <ol className="list-decimal space-y-1 pl-6">
              {topic.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
          </div>
        )}
        {topic.careful && (
          <p className="flex gap-2 rounded-2xl bg-amber-50 p-3 font-semibold text-amber-800">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2.2} /> {topic.careful}
          </p>
        )}
      </div>
      <CircuitShow demo={topic.demo} />
    </div>
  );
}

/** A new thing right before the level that needs it: the first time it cannot be skipped for 20 seconds. */
export function TopicIntro({ topic, step, total, onDone }: { topic: Topic; step: number; total: number; onDone: () => void }) {
  const left = useReadingPause(topicKey(topic));
  useEffect(() => {
    window.scrollTo(0, 0); // returns a promise in new browsers: it must not become the clean-up of the effect
  }, [topic]);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#e6e7ee] bg-white p-5 shadow-sm sm:p-6 low:p-4">
        <p className="text-sm font-extrabold uppercase tracking-wide text-violet-500">✨ Новое перед уровнем{total > 1 ? ` · ${step} из ${total}` : ""}</p>
        <h1 className="mb-4 text-2xl font-extrabold text-slate-800 sm:text-3xl low:mb-2">
          {topic.emoji} {topic.title}
        </h1>
        <TopicBody topic={topic} />
      </div>
      {/* always in sight, however long the text is */}
      <div className="sticky bottom-3 z-10 mt-4 flex justify-center low:mt-2">
        <button type="button" onClick={onDone} disabled={left > 0} className="rounded-lg bg-[#4d16c9] px-8 py-3 text-lg font-extrabold tabular-nums text-white shadow-lg hover:bg-[#4514b5] disabled:cursor-wait disabled:bg-[#8b74d6] low:py-2">
          {left > 0 ? waitLabel(left) : step < total ? "Дальше" : "Понятно, к уровню!"}
        </button>
      </div>
    </div>
  );
}

export function TopicList({ topics }: { topics: Topic[] }) {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <ul className="space-y-2.5">
      {topics.map((t) => {
        const on = open === t.id;
        return (
          <li key={t.id} className="overflow-hidden rounded-2xl border-2 border-slate-200 bg-white text-left">
            <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : t.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-violet-50">
              <span className="text-3xl">{t.emoji}</span>
              <span className="flex-1 text-lg font-extrabold text-slate-800">{t.title}</span>
              <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${on ? "rotate-180" : ""}`} strokeWidth={2.4} />
            </button>
            {on && (
              <div className="border-t border-slate-200 p-4 sm:p-5">
                <TopicBody topic={t} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** "/spark/guide": every topic, chapter by chapter. */
export function GuidePage() {
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-center text-3xl font-extrabold text-slate-800 dark:text-slate-100">📖 Справочник деталей</h1>
      <p className="mb-6 mt-2 text-center font-semibold text-slate-500">Как соединять, почему горит и что внутри. Нажми на тему и смотри, как цепь собирается сама.</p>
      {CHAPTERS.filter((c) => TOPICS.some((t) => t.chapter === c.id)).map((c) => (
        <section key={c.id} className="mb-7">
          <h2 className="mb-3 text-lg font-extrabold text-slate-800 dark:text-slate-100">
            {c.emoji} Глава {c.id}. {c.name}
          </h2>
          <TopicList topics={TOPICS.filter((t) => t.chapter === c.id)} />
        </section>
      ))}
    </div>
  );
}
