import { Minus, Plus } from "lucide-react";
import { MAX_CELLS, MAX_OHMS, type Live, type Part, type Setup } from "./circuit";

// The knobs of a circuit: how many batteries, how much resistance — and how much current the LED gets.

const ROUND = "flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-white disabled:opacity-30";
export const hasKnobs = (parts: Part[]) => parts.some((p) => p.adjust);

export function Tuning({ parts, setup, live, locked = false, onChange }: { parts: Part[]; setup: Setup; live: Live; locked?: boolean; onChange: (next: Partial<Setup>) => void }) {
  const led = parts.find((p) => p.kind === "led");
  const amps = led ? live.parts[led.id].amps : 0;
  return (
    <div className="space-y-3">
      {parts
        .filter((p) => p.kind === "battery" && p.adjust)
        .map((p) => {
          const n = setup.cells[p.id];
          const set = (v: number) => onChange({ cells: { ...setup.cells, [p.id]: v } });
          return (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-extrabold text-slate-700">🔋 {p.name.charAt(0).toUpperCase() + p.name.slice(1)}</p>
              <div className="flex items-center gap-2">
                <button type="button" className={ROUND} disabled={locked || n <= 1} onClick={() => set(n - 1)} aria-label={`Убрать: ${p.name}`}>
                  <Minus className="h-4 w-4" strokeWidth={3} />
                </button>
                <span className="w-16 text-center text-lg font-black tabular-nums text-slate-800">{n * 3} В</span>
                <button type="button" className={ROUND} disabled={locked || n >= MAX_CELLS} onClick={() => set(n + 1)} aria-label={`Добавить: ${p.name}`}>
                  <Plus className="h-4 w-4" strokeWidth={3} />
                </button>
              </div>
            </div>
          );
        })}
      {parts
        .filter((p) => p.kind === "resistor" && p.adjust)
        .map((p) => (
          <label key={p.id} className="block">
            <span className="flex justify-between font-extrabold text-slate-700">
              Сопротивление <span className="tabular-nums">{setup.ohms[p.id]}</span>
            </span>
            <input type="range" min={0} max={MAX_OHMS} step={1} value={setup.ohms[p.id]} disabled={locked} onChange={(e) => onChange({ ohms: { ...setup.ohms, [p.id]: Number(e.target.value) } })} className="w-full accent-violet-600" />
            {led && (
              // how much current the LED gets: too little, right, too much
              <span className="mt-1 block">
                <span className="relative flex h-4 overflow-hidden rounded-full" aria-hidden="true">
                  <span className="w-[34%] bg-[#facc15]" />
                  <span className="w-[32%] bg-[#22c55e]" />
                  <span className="flex-1 bg-[#ef4444]" />
                  <span className="absolute top-0 h-full w-1.5 rounded bg-[#0f172a] transition-[left]" style={{ left: `${Math.min(97, (amps / 2.5) * 100)}%` }} />
                </span>
                <span className="mt-1 block text-sm font-semibold text-slate-500">Ток: {amps < 0.05 ? "не идёт" : amps < 0.85 ? "мало" : amps <= 1.65 ? "в самый раз" : "слишком много!"}</span>
              </span>
            )}
          </label>
        ))}
    </div>
  );
}
