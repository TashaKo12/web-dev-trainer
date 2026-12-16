import type { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { useReadingPause, waitLabel } from "./readingPause";

// Short theory for the children's games (1 ступень): how the idea of a level looks in a real program.

export type CodeExample = { code: string; out?: string; note?: string };
export type GameTheory = { title: string; text: string[]; examples: CodeExample[] };

/** A piece of code (and what the program prints). Fixed colours: it looks the same in the light and the dark theme. */
export function CodeBox({ code, out, note, columns = 1 }: CodeExample & { columns?: 1 | 2 | 3 }) {
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-[#334155] bg-[#0f172a] text-left">
      {note && <p className="border-b border-[#334155] bg-[#1e293b] px-4 py-2 text-sm font-semibold text-[#cbd5e1]">{note}</p>}
      <pre
        className={`px-4 py-3 font-mono leading-relaxed text-[#a7f3d0] ${columns === 1 ? "overflow-x-auto text-[0.95rem]" : "whitespace-pre-wrap text-sm"}`}
        style={columns === 1 ? undefined : { columnCount: columns, columnGap: "1rem" }}
      >
        {code}
      </pre>
      {out && (
        <div className="border-t border-[#334155] px-4 py-2">
          <p className="text-xs font-bold uppercase tracking-wide text-[#94a3b8]">Результат</p>
          <pre className="font-mono text-[0.95rem] leading-relaxed text-[#fde68a]">{out}</pre>
        </div>
      )}
    </div>
  );
}

export function TheoryCard({ theory, onDone, doneLabel = "Понятно, к заданиям!", children }: { theory: GameTheory; onDone: () => void; doneLabel?: string; /** More under the examples. */ children?: ReactNode }) {
  const left = useReadingPause(theory.title + theory.text[0]);
  return (
    <div className="mx-auto max-w-3xl rounded-xl border border-[#e6e7ee] bg-white p-5 shadow-sm sm:p-8">
      <p className="mb-1 inline-flex items-center gap-1.5 text-sm font-extrabold uppercase tracking-wide text-violet-500">
        <BookOpen className="h-4 w-4" strokeWidth={2.4} /> Теория программиста
      </p>
      <h2 className="mb-4 text-2xl font-extrabold text-slate-800 sm:text-3xl">{theory.title}</h2>
      <div className="space-y-3 text-lg leading-relaxed text-slate-700">
        {theory.text.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </div>
      <div className="mt-5 space-y-4">
        {theory.examples.map((ex) => (
          <CodeBox key={ex.code} {...ex} />
        ))}
      </div>
      {children}
      <div className="mt-6 flex justify-center">
        <button type="button" onClick={onDone} disabled={left > 0} className="rounded-lg bg-[#4d16c9] hover:bg-[#4514b5] px-8 py-3 text-lg font-extrabold tabular-nums text-white shadow disabled:cursor-wait disabled:opacity-60">
          {left > 0 ? waitLabel(left) : doneLabel}
        </button>
      </div>
    </div>
  );
}

/** The small «Теория» button next to a level title. */
export function TheoryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border-2 border-violet-200 bg-white px-4 py-1.5 text-sm font-extrabold text-violet-600 hover:border-violet-400"
    >
      <BookOpen className="h-4 w-4" strokeWidth={2.4} /> Теория
    </button>
  );
}
