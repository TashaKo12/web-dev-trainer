import { useState } from "react";
import { ChevronDown, Star } from "lucide-react";
import { formatDate, formatDuration } from "../lib/reports";
import type { GameReport } from "../lib/gameReports";

// The games of the first stage: how many levels are passed in every bay, deck or island.
// Shown to the student on their page and to the teacher in the student's card.

function GameRow({ report: r }: { report: GameReport }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-2xl border-2 border-slate-200 bg-white">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 p-3 text-left">
        <span className="text-3xl">{r.game.emoji}</span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-extrabold text-slate-800">{r.game.title}</span>
            <span className="text-xs text-slate-500">
              пройдено {r.passed} из {r.total}
              {r.time > 0 && ` · время ${formatDuration(r.time)}`}
              {r.lastAt && ` · ${formatDate(r.lastAt)}`}
            </span>
          </span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-100">
            <span className="block h-full rounded-full bg-violet-500" style={{ width: `${(r.passed / r.total) * 100}%` }} />
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-slate-600">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {r.stars} из {r.total * 3}
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-400 transition ${open ? "rotate-180" : ""}`} strokeWidth={2} />
      </button>
      {open && (
        <ul className="space-y-2 border-t border-slate-200 p-3 text-sm">
          {r.parts.map((p) => (
            <li key={p.name} className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[15rem_3rem_1fr]">
              <span className="font-bold text-slate-700">
                {p.emoji} {p.name}
              </span>
              <span className={`text-xs font-bold ${p.passed === p.levels.length ? "text-emerald-600" : "text-slate-500"}`}>
                {p.passed}/{p.levels.length}
              </span>
              <span className="flex flex-wrap gap-1.5">
                {p.levels.map((l, i) => (
                  <span
                    key={l.id}
                    title={`${i + 1}. ${l.title}: ${l.stars ? `звёзд ${l.stars} из 3` : "не пройден"}${l.at ? `, ${formatDate(l.at)}` : ""}`}
                    className={`inline-flex min-w-[2.75rem] items-center justify-center gap-1 rounded-lg px-1.5 py-0.5 text-xs font-bold ${l.stars ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}
                  >
                    {i + 1}
                    {l.stars > 0 && <span>{"★".repeat(l.stars)}</span>}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function GameProgress({ reports }: { reports: GameReport[] }) {
  return (
    <div className="space-y-2">
      {reports.map((r) => (
        <GameRow key={r.game.id} report={r} />
      ))}
    </div>
  );
}
