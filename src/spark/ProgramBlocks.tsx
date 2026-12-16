import { useState } from "react";
import { ChevronUp, Minus, Plus, X } from "lucide-react";
import type { Block } from "./circuit";

// The program for Bolt's brain: ready blocks go to the chosen place — the program itself, «повтори» or a part of «если».

/** Where new blocks go: the whole program, or the inside of a block (its id and which of the two lists). */
type Place = { id: string; part: "body" | "other" } | null;
type Change = (list: Block[]) => Block[];

const inside = (b: Block, f: (list: Block[], id: string, part: "body" | "other") => Block[]): Block =>
  b.k === "repeat" ? { ...b, body: f(b.body, b.id, "body") } : b.k === "if" ? { ...b, body: f(b.body, b.id, "body"), other: f(b.other, b.id, "other") } : b;

/** Changes one list of the program and leaves the rest as it is. */
function changeList(list: Block[], place: Place, change: Change): Block[] {
  if (!place) return change(list);
  return list.map((b) => inside(b, (l, id, part) => (id === place.id && part === place.part ? change(l) : changeList(l, place, change))));
}
const changeBlock = (list: Block[], id: string, change: (b: Block) => Block): Block[] => list.map((b) => (b.id === id ? change(b) : inside(b, (l) => changeBlock(l, id, change))));
const hasBlock = (list: Block[], id: string): boolean => list.some((b) => b.id === id || (b.k === "repeat" && hasBlock(b.body, id)) || (b.k === "if" && (hasBlock(b.body, id) || hasBlock(b.other, id))));

const LOOK = { on: "bg-[#15803d]", off: "bg-[#475569]", wait: "bg-[#0369a1]", repeat: "bg-[#c2410c]", if: "bg-[#7e22ce]" };
const BLOCK = "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-extrabold text-white";
const SMALL = "flex h-6 w-6 items-center justify-center rounded-md bg-black/20 hover:bg-black/40 disabled:opacity-30";

export function ProgramBlocks({
  program,
  onChange,
  outs,
  withIf,
  locked,
}: {
  program: Block[];
  onChange: (p: Block[]) => void;
  outs: Partial<Record<"1" | "2", string>>;
  withIf: boolean;
  locked: boolean;
}) {
  const [chosen, setChosen] = useState<Place>(null);
  const place = chosen && hasBlock(program, chosen.id) ? chosen : null; // the block could have been thrown away

  function add(make: (id: string) => Block) {
    const b = make(Math.random().toString(36).slice(2));
    onChange(changeList(program, place, (l) => [...l, b]));
    // the next blocks go inside the new one
    if (b.k === "repeat" || b.k === "if") setChosen({ id: b.id, part: "body" });
  }
  const label = (b: Block) => (b.k === "on" || b.k === "off" ? `${b.k === "on" ? "включи" : "выключи"} ${outs[b.pin] ?? b.pin}` : b.k === "wait" ? "жди 1 секунду" : b.k === "repeat" ? "повтори" : "если кнопка нажата");

  const same = (p: Place) => (p?.id ?? "") === (place?.id ?? "") && (!p || p.part === place?.part);
  const List = (list: Block[], here: Place) => (
    <div className={`rounded-lg border-2 border-dashed p-1.5 ${same(here) ? "border-[#facc15] bg-[#facc15]/10" : "border-[#475569]"}`}>
      <ul className="flex flex-col gap-1">
        {list.map((b, i) => (
          <li key={b.id}>
            <div className={`${BLOCK} ${LOOK[b.k]}`}>
              <span className="min-w-0 flex-1">{label(b)}</span>
              {b.k === "repeat" && (
                <span className="flex items-center gap-1">
                  <button type="button" className={SMALL} disabled={locked || b.n <= 2} aria-label="Меньше повторов" onClick={() => onChange(changeBlock(program, b.id, (x) => ({ ...x, n: b.n - 1 }) as Block))}>
                    <Minus className="h-3.5 w-3.5" strokeWidth={3} />
                  </button>
                  <span className="w-4 text-center text-base">{b.n}</span>
                  <button type="button" className={SMALL} disabled={locked || b.n >= 9} aria-label="Больше повторов" onClick={() => onChange(changeBlock(program, b.id, (x) => ({ ...x, n: b.n + 1 }) as Block))}>
                    <Plus className="h-3.5 w-3.5" strokeWidth={3} />
                  </button>
                </span>
              )}
              <button type="button" className={SMALL} disabled={locked || i === 0} aria-label="Поднять выше" onClick={() => onChange(changeList(program, here, (l) => l.map((x, k) => (k === i - 1 ? l[i] : k === i ? l[i - 1] : x))))}>
                <ChevronUp className="h-4 w-4" strokeWidth={3} />
              </button>
              <button type="button" className={SMALL} disabled={locked} aria-label="Убрать блок" onClick={() => onChange(changeList(program, here, (l) => l.filter((x) => x.id !== b.id)))}>
                <X className="h-4 w-4" strokeWidth={3} />
              </button>
            </div>
            {b.k === "repeat" && <div className="ml-4 mt-1">{List(b.body, { id: b.id, part: "body" })}</div>}
            {b.k === "if" && (
              <div className="ml-4 mt-1 space-y-1">
                {List(b.body, { id: b.id, part: "body" })}
                <p className={`${BLOCK} ${LOOK.if} -ml-4`}>иначе</p>
                {List(b.other, { id: b.id, part: "other" })}
              </div>
            )}
          </li>
        ))}
      </ul>
      {/* the place where the next block will go */}
      <button
        type="button"
        disabled={locked}
        aria-pressed={same(here)}
        onClick={() => setChosen(here)}
        className={`${list.length ? "mt-1" : ""} w-full rounded-md px-2 py-0.5 text-left text-xs font-bold ${same(here) ? "text-[#fde047]" : "text-[#94a3b8] hover:text-white"}`}
      >
        {same(here) ? "▸ блоки добавляются сюда" : "добавлять сюда"}
      </button>
    </div>
  );

  const tools: { k: Block["k"]; text: string; make: (id: string) => Block }[] = [
    ...(Object.keys(outs) as ("1" | "2")[]).flatMap((pin) => [
      { k: "on" as const, text: `включи ${outs[pin]}`, make: (id: string): Block => ({ id, k: "on", pin }) },
      { k: "off" as const, text: `выключи ${outs[pin]}`, make: (id: string): Block => ({ id, k: "off", pin }) },
    ]),
    { k: "wait", text: "жди 1 секунду", make: (id) => ({ id, k: "wait" }) },
    { k: "repeat", text: "повтори", make: (id) => ({ id, k: "repeat", n: 2, body: [] }) },
    ...(withIf ? [{ k: "if" as const, text: "если кнопка нажата", make: (id: string): Block => ({ id, k: "if", body: [], other: [] }) }] : []),
  ];

  return (
    <div>
      <p className="mb-1.5 text-xs font-bold text-slate-500">Нажми на блок, чтобы добавить его в программу:</p>
      <div className="mb-2.5 flex flex-wrap gap-1.5">
        {tools.map((t) => (
          <button key={t.text} type="button" disabled={locked} onClick={() => add(t.make)} className={`${BLOCK} ${LOOK[t.k]} transition hover:brightness-125 disabled:opacity-50`}>
            <Plus className="h-3.5 w-3.5" strokeWidth={3} /> {t.text}
          </button>
        ))}
      </div>
      <div className="rounded-xl bg-[#0f172a] p-2">{List(program, null)}</div>
    </div>
  );
}
