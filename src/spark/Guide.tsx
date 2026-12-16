import { useState } from "react";
import { ChevronDown, RotateCcw, ShieldAlert } from "lucide-react";
import { solve, type Setup } from "./circuit";
import { CircuitBoard } from "./CircuitBoard";
import { CHAPTERS, ITEMS, SHORT_TEXT } from "./data";
import { demoSetup, TOPICS, type Demo, type Topic } from "./topics";
import { hasKnobs, Tuning } from "./Tuning";

// The reference book: a topic unfolds into a short text, the steps and a live circuit to play with.

function LiveDemo({ demo }: { demo: Demo }) {
  const [setup, setSetup] = useState<Setup>(() => demoSetup(demo));
  const [pins, setPins] = useState<Record<string, boolean>>({});
  const live = solve(demo.parts, setup, ITEMS, pins);
  const burnt = Object.values(live.parts).some((p) => p.state === "burnt");
  const change = (next: Partial<Setup>) => setSetup((s) => ({ ...s, ...next }));
  const slot = demo.parts.find((p) => p.kind === "slot");
  const chip = (on: boolean) => `rounded-full border-2 px-3 py-1 text-sm font-extrabold ${on ? "border-violet-500 bg-violet-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-violet-300"}`;
  return (
    <div>
      <p className="mb-2 rounded-2xl bg-violet-50 px-4 py-2 font-bold text-violet-800">👉 {demo.task}</p>
      <CircuitBoard
        parts={demo.parts}
        items={ITEMS}
        setup={setup}
        live={live}
        locked={false}
        onConnect={(a, b) => {
          if (!setup.wires.some((w) => !w.broken && ((w.a === a && w.b === b) || (w.a === b && w.b === a)))) change({ wires: [...setup.wires, { a, b }] });
        }}
        onCut={(w) => change({ wires: setup.wires.filter((x) => x !== w) })}
        onPress={(id, on) => change({ closed: { ...setup.closed, [id]: on } })}
      />
      <div className="mt-2 space-y-2">
        {slot && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {demo.tray?.map((t) => {
              const item = ITEMS.find((i) => i.id === t)!;
              const here = setup.items[slot.id] === t;
              return (
                <button key={t} type="button" aria-pressed={here} onClick={() => change({ items: { ...setup.items, [slot.id]: here ? null : t } })} className={chip(here)}>
                  {item.emoji} {item.name}
                </button>
              );
            })}
          </div>
        )}
        {demo.pins && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {demo.pins.map((p) => (
              <button key={p} type="button" aria-pressed={!!pins[p]} onClick={() => setPins({ ...pins, [p]: !pins[p] })} className={chip(!!pins[p])}>
                {pins[p] ? `выключи ${p}` : `включи ${p}`}
              </button>
            ))}
          </div>
        )}
        {hasKnobs(demo.parts) && <Tuning parts={demo.parts} setup={setup} live={live} onChange={change} />}
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm font-bold text-rose-600">
            {live.short ? SHORT_TEXT : burnt ? "Сгорело! Току слишком много." : ""}
          </p>
          <button
            type="button"
            onClick={() => {
              setSetup(demoSetup(demo));
              setPins({});
            }}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-slate-500 hover:text-violet-600"
          >
            <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> Вернуть как было
          </button>
        </div>
      </div>
    </div>
  );
}

export function TopicList({ topics, first = false }: { topics: Topic[]; /** The first topic is open at once. */ first?: boolean }) {
  const [open, setOpen] = useState<string | null>(first ? (topics[0]?.id ?? null) : null);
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
              <div className="grid grid-cols-[minmax(0,1fr)] gap-5 border-t border-slate-200 p-4 sm:p-5 md:grid-cols-2">
                <div className="space-y-3 leading-relaxed text-slate-700">
                  {t.text.map((p) => (
                    <p key={p}>{p}</p>
                  ))}
                  {t.steps && (
                    <div>
                      <p className="mb-1 font-extrabold text-slate-800">Как соединять</p>
                      <ol className="list-decimal space-y-1 pl-6">
                        {t.steps.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ol>
                    </div>
                  )}
                  {t.careful && (
                    <p className="flex gap-2 rounded-2xl bg-amber-50 p-3 font-semibold text-amber-800">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" strokeWidth={2.2} /> {t.careful}
                    </p>
                  )}
                </div>
                <LiveDemo demo={t.demo} />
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
      <p className="mb-6 mt-2 text-center font-semibold text-slate-500">Как соединять, почему горит и что внутри. Все схемы живые: трогай, ломай и чини!</p>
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
