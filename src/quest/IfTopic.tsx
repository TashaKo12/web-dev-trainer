import { useMemo } from "react";
import { BlockTopicPages, LoopedShow } from "../components/TopicIntro";
import { Board } from "./Board";
import { ProgramView, TOOL } from "./Program";
import { parseMap, type Frame, type Grid } from "./engine";
import { ifShow, ifTopicKey, taskShow, type IfMoment, type IfTopic } from "./ifTopics";

const nothing = () => {};
const standing = (g: Grid, dir: Frame["dir"]): Frame => ({ x: g.start.x, y: g.start.y, dir, got: [], watered: [], path: "", rounds: {} });

/** The program and the map next to it; `buttons` — the commands too, the pressed one glows. */
function Show({ demo, moments, exit, buttons = false }: { demo: IfTopic["demo"]; moments: IfMoment[]; exit: string; buttons?: boolean }) {
  const grids = useMemo(() => demo.maps.map(parseMap), [demo]);
  return (
    <LoopedShow moments={moments}>
      {(i) => {
        const { map, program, into, press } = moments[i];
        const frame = moments[i].frame ?? standing(grids[map], demo.dir);
        return (
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div>
              {buttons && (
                <div className="mb-2 flex gap-1.5">
                  {(["F", "L", "R"] as const).map((c) => {
                    const Icon = TOOL[c].icon;
                    return (
                      <span key={c} className={`flex items-center gap-1 rounded-xl border-b-4 px-2 py-0.5 text-xs font-extrabold text-white transition ${TOOL[c].cls} ${press === c ? "scale-110 ring-4 ring-amber-300" : "opacity-60"}`}>
                        <Icon className="h-4 w-4" strokeWidth={2.5} /> {TOOL[c].label}
                      </span>
                    );
                  })}
                </div>
              )}
              <ProgramView shown program={program} into={into} onInto={nothing} onChange={nothing} frame={frame.path ? frame : null} failed={null} onRemove={nothing} onSetCount={nothing} withFn={false} />
            </div>
            <div className="mx-auto w-full max-w-[13rem]">
              <Board key={map} grid={grids[map]} frame={frame} exit={exit} mood={frame.event === "win" ? "love" : "happy"} />
            </div>
          </div>
        );
      }}
    </LoopedShow>
  );
}

/** The block «Если» explained: the theory, how it is used in a level, a short test. */
export function IfTopicIntro({ topic, exit, passed, onDone }: { topic: IfTopic; exit: string; passed: boolean; onDone: () => void }) {
  const demo = useMemo(() => ifShow(topic.demo), [topic]);
  const task = useMemo(() => taskShow(topic.task), [topic]);
  return (
    <BlockTopicPages
      topic={topic}
      readKey={ifTopicKey(topic)}
      demo={<Show demo={topic.demo} moments={demo} exit={exit} />}
      task={<Show demo={topic.task} moments={task} exit={exit} buttons />}
      passed={passed}
      onDone={onDone}
    />
  );
}
