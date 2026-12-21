import { useEffect, useState, type ReactNode } from "react";
import { Check, Pause, Play, X } from "lucide-react";
import { isTeacher } from "../lib/teacher";
import { CodeBox } from "./GameTheory";
import { markRead, needsReading, READING_SECONDS, useReadingPause, waitLabel } from "./readingPause";

// A new thing shown right before the level that needs it first: words on the left, a looped show on the right.

/** The teacher sees every topic too: once a visit and without waiting. */
const shownToTeacher = new Set<string>();
/** Should the topic open by itself before the level? `readKey` — see readingPause.ts. */
export const topicIsNew = (readKey: string, passed: boolean) => (isTeacher() ? !shownToTeacher.has(readKey) : !passed && needsReading(readKey));

/** The page of one topic. The first time it cannot be skipped for 20 seconds. */
export function TopicCard({
  readKey,
  title,
  step = 1,
  total = 1,
  onDone,
  children,
}: {
  readKey: string;
  title: string;
  step?: number;
  total?: number;
  onDone: () => void;
  children: ReactNode;
}) {
  const left = useReadingPause(readKey);
  useEffect(() => {
    window.scrollTo(0, 0); // returns a promise in new browsers: it must not become the clean-up of the effect
  }, [readKey]);
  return (
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#e6e7ee] bg-white p-5 shadow-sm sm:p-6 low:p-4">
        <p className="text-sm font-extrabold uppercase tracking-wide text-violet-500">✨ Новое перед уровнем{total > 1 ? ` · ${step} из ${total}` : ""}</p>
        <h1 className="mb-4 text-2xl font-extrabold text-slate-800 sm:text-3xl low:mb-2">{title}</h1>
        {children}
      </div>
      {/* always in sight, however long the text is */}
      <div className="sticky bottom-3 z-10 mt-4 flex justify-center low:mt-2">
        <button
          type="button"
          onClick={() => {
            shownToTeacher.add(readKey);
            onDone();
          }}
          disabled={left > 0}
          className="rounded-lg bg-[#4d16c9] px-8 py-3 text-lg font-extrabold tabular-nums text-white shadow-lg hover:bg-[#4514b5] disabled:cursor-wait disabled:bg-[#8b74d6] low:py-2"
        >
          {left > 0 ? waitLabel(left) : step < total ? "Дальше" : "Понятно, к уровню!"}
        </button>
      </div>
    </div>
  );
}

/** The first option is the right one: on the screen they are mixed. */
export type Question = { ask: string; code?: string; options: string[]; why: string };
/** The words of a topic about a block: what it is, then its parts one by one; `plan` — how to use it in a level. */
export type BlockTopic = { title: string; text: string[]; parts: { name: string; about: string }[]; plan: string[]; quiz: Question[] };

const doneKey = (readKey: string) => `${readKey}:done`;
/** A topic with a test is behind only when the test is. */
export const blockTopicIsNew = (readKey: string, passed: boolean) => topicIsNew(doneKey(readKey), passed);

const PAGES = ["Теория", "В программе", "Проверь себя"];

/** A topic about a block: the theory, the same thing in a program like in a level, then a short test. */
export function BlockTopicPages({ topic, readKey, demo, task, passed, onDone }: { topic: BlockTopic; readKey: string; demo: ReactNode; task: ReactNode; /** The level of the topic is passed: nothing holds the child here. */ passed: boolean; onDone: () => void }) {
  const [page, setPage] = useState(0);
  const [reached, setReached] = useState(0); // the pages behind can be opened again
  const [free] = useState(() => passed || isTeacher() || !needsReading(doneKey(readKey))); // read before: every page is open
  const left = useReadingPause(page < 2 ? `${readKey}:${page + 1}` : null);
  useEffect(() => {
    window.scrollTo(0, 0); // see the note above: braces are needed
  }, [page]);
  function go(p: number) {
    setPage(p);
    setReached(Math.max(reached, p));
  }
  function finish() {
    markRead(doneKey(readKey));
    shownToTeacher.add(doneKey(readKey));
    onDone();
  }
  return (
    <div className="mx-auto max-w-6xl">
      <div className="rounded-2xl border border-[#e6e7ee] bg-white p-5 shadow-sm sm:p-6 low:p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2 low:mb-2">
          {PAGES.map((name, p) => (
            <button
              key={name}
              type="button"
              disabled={!free && p > reached}
              aria-current={p === page ? "step" : undefined}
              onClick={() => go(p)}
              className={`rounded-full border-2 px-3 py-1 text-sm font-extrabold low:py-0.5 ${p === page ? "border-violet-500 bg-violet-600 text-white" : "border-slate-200 text-slate-500 hover:border-violet-300 disabled:opacity-50"}`}
            >
              {p + 1}. {name}
            </button>
          ))}
          {free && (
            <button type="button" onClick={finish} className="ml-auto rounded-full px-3 py-1 text-sm font-bold text-violet-600 hover:bg-violet-50 low:py-0.5">
              Сразу к уровню →
            </button>
          )}
        </div>
        <h1 className="mb-4 text-2xl font-extrabold text-slate-800 sm:text-3xl low:mb-2">{topic.title}</h1>
        {/* stays there while the child looks into the theory again: the answers are not lost */}
        {reached === 2 && (
          <div className={page === 2 ? "" : "hidden"}>
            <Quiz questions={topic.quiz} onDone={finish} />
          </div>
        )}
        {page < 2 && (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
            {page === 0 ? (
              <div className="space-y-3 leading-relaxed text-slate-700">
                {topic.text.map((t) => (
                  <p key={t}>{t}</p>
                ))}
                <ul className="space-y-2">
                  {topic.parts.map((p) => (
                    <li key={p.name} className="rounded-2xl bg-slate-50 px-3 py-2">
                      <b className="text-violet-700">{p.name}</b> — {p.about}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <div className="leading-relaxed text-slate-700">
                <p className="mb-3">Вот как это выглядит в задании. Смотри, как программу собирают и запускают.</p>
                <ol className="space-y-2">
                  {topic.plan.map((t, i) => (
                    <li key={t} className="flex items-start gap-3 rounded-2xl bg-slate-50 px-3 py-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-600 text-sm font-extrabold text-white">{i + 1}</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {/* a key: the second show starts from its beginning */}
            <div key={page}>{page === 0 ? demo : task}</div>
          </div>
        )}
      </div>
      {page < 2 && (
        <div className="sticky bottom-3 z-10 mt-4 flex flex-col items-center gap-1 low:mt-2">
          <button
            type="button"
            onClick={() => go(page + 1)}
            disabled={left > 0}
            className="rounded-lg bg-[#4d16c9] px-8 py-3 text-lg font-extrabold tabular-nums text-white shadow-lg hover:bg-[#4514b5] disabled:cursor-wait disabled:bg-[#8b74d6] low:py-2"
          >
            {left > 0 ? waitLabel(left) : page === 0 ? "Дальше: как это в программе" : "Дальше: проверь себя"}
          </button>
          {isTeacher() && <p className="text-sm font-semibold text-slate-400">Ученик в первый раз ждёт здесь {READING_SECONDS} секунд</p>}
        </div>
      )}
    </div>
  );
}

const mixed = (n: number) => {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
};

/** One question after another; the next one opens after the right answer. A mistake costs nothing. */
function Quiz({ questions, onDone }: { questions: Question[]; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const [order, setOrder] = useState(() => mixed(questions[0].options.length));
  const [tried, setTried] = useState<number[]>([]);
  const q = questions[at];
  const right = tried.includes(0);
  const last = at === questions.length - 1;
  return (
    <div className="mx-auto max-w-2xl">
      <p className="mb-2 text-sm font-extrabold uppercase tracking-wide text-violet-500">
        Вопрос {at + 1} из {questions.length}
      </p>
      <p className="mb-3 text-lg font-bold text-slate-800">{q.ask}</p>
      {q.code && (
        <div className="mb-3">
          <CodeBox code={q.code} />
        </div>
      )}
      <div className="space-y-2">
        {order.map((k) => {
          const chosen = tried.includes(k);
          return (
            <button
              key={k}
              type="button"
              disabled={right || chosen}
              onClick={() => setTried([...tried, k])}
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2.5 text-left font-bold ${
                chosen ? (k === 0 ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-rose-200 bg-rose-50 text-rose-800") : "border-slate-200 bg-white text-slate-700 enabled:hover:border-violet-400 disabled:opacity-50"
              }`}
            >
              {q.options[k]}
              {chosen && (k === 0 ? <Check className="h-5 w-5 shrink-0" strokeWidth={3} /> : <X className="h-5 w-5 shrink-0" strokeWidth={3} />)}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex min-h-[4rem] flex-wrap items-center justify-between gap-3" role="status">
        <p className={`min-w-0 flex-1 basis-64 font-semibold ${right ? "text-emerald-700" : "text-rose-700"}`}>{right ? `Верно! ${q.why}` : tried.length ? "Пока нет. Подумай ещё — теорию можно открыть сверху." : ""}</p>
        {right && (
          <button
            type="button"
            onClick={() => {
              if (last) return onDone();
              setAt(at + 1);
              setTried([]);
              setOrder(mixed(questions[at + 1].options.length));
            }}
            className="rounded-lg bg-[#4d16c9] px-7 py-2.5 text-lg font-extrabold text-white shadow-lg hover:bg-[#4514b5]"
          >
            {last ? "К уровню!" : "Следующий вопрос"}
          </button>
        )}
      </div>
    </div>
  );
}

/** One moment of a show: how long it stays and what is told about it. */
export type Moment = { ms: number; say: string };

/** Goes through the moments round and round; the child only watches and can stop it to read in peace. */
export function LoopedShow({ moments, children }: { moments: Moment[]; children: (i: number) => ReactNode }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => setI((i + 1) % moments.length), moments[i].ms);
    return () => clearTimeout(t);
  }, [i, paused, moments]);
  return (
    <div>
      <p className="mb-2 flex min-h-[4.5rem] items-center rounded-2xl bg-violet-50 px-4 py-2 font-bold text-violet-800">{moments[i].say}</p>
      <div className="pointer-events-none">{children(i)}</div>
      <div className="mt-2 flex justify-end">
        <button type="button" onClick={() => setPaused(!paused)} className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-violet-600">
          {paused ? <Play className="h-4 w-4" fill="currentColor" strokeWidth={2} /> : <Pause className="h-4 w-4" fill="currentColor" strokeWidth={2} />}
          {paused ? "Продолжить" : "Пауза"}
        </button>
      </div>
    </div>
  );
}
