import { useMemo } from "react";
import { BlockTopicPages, LoopedShow } from "../components/TopicIntro";
import { initial, parseGrid } from "./engine";
import { StationBoard } from "./StationBoard";
import { wordShow, wordTaskShow, wordTopicKey, type WordMoment, type WordTopic } from "./ifTopics";

/** The code and the map next to it: the line that works now is lit, skipped lines fade, a line just written is framed. */
function Show({ demo, moments }: { demo: WordTopic["demo"]; moments: WordMoment[] }) {
  const grids = useMemo(() => demo.maps.map(parseGrid), [demo]);
  const { w, h } = grids[0];
  return (
    <LoopedShow moments={moments}>
      {(i) => {
        const { map, off, lines, written } = moments[i];
        const state = moments[i].state ?? initial(grids[map], demo.start);
        const tone = state.ask ? (state.ask.yes ? "bg-[#047857] text-white" : "bg-[#be123c] text-white") : "bg-[#facc15] text-[#422006]";
        return (
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
            <div className="overflow-hidden rounded-2xl border-2 border-[#334155] bg-[#0f172a] py-2 font-mono text-[0.95rem] leading-7">
              {lines.map((line, n) => {
                const on = state.line === n + 1;
                return (
                  <div key={n} className={`min-h-[1.75rem] whitespace-pre px-3 ${on ? tone : written === n + 1 ? "bg-[#6d28d9] text-white" : "text-[#a7f3d0]"} ${off.includes(n + 1) ? "opacity-30" : ""}`}>
                    {line}
                    {on && state.ask && <b className="ml-2 font-sans">{state.ask.yes ? "да" : "нет"}</b>}
                  </div>
                );
              })}
            </div>
            {/* a high narrow map must not get taller than the code */}
            <div className="mx-auto w-full" style={{ maxWidth: `${Math.min(14, (14 * w) / h) + 1}rem` }}>
              <StationBoard key={map} grid={grids[map]} state={state} />
            </div>
          </div>
        );
      }}
    </LoopedShow>
  );
}

/** «Если» explained: the theory, how it is used in a level, a short test. */
export function WordTopicIntro({ topic, passed, onDone }: { topic: WordTopic; passed: boolean; onDone: () => void }) {
  const demo = useMemo(() => wordShow(topic.demo, topic.station), [topic]);
  const task = useMemo(() => wordTaskShow(topic), [topic]);
  return <BlockTopicPages topic={topic} readKey={wordTopicKey(topic)} demo={<Show demo={topic.demo} moments={demo} />} task={<Show demo={topic.task} moments={task} />} passed={passed} onDone={onDone} />;
}
