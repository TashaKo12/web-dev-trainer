import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Lock, Star } from "lucide-react";

// The parts of a station map, the same for both stations: a card of one bay, the sealed heart in the middle
// and the path of levels inside a bay.

const CARD = "relative overflow-hidden rounded-3xl border-2 p-4 text-left transition sm:p-5";

/** The round place for the prize of a bay: empty until the bay is repaired. */
export function PrizeSlot({ color, got, size = "h-7 w-7", children }: { color: string; got: boolean; size?: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex ${size} items-center justify-center rounded-full border-2 text-sm ${got ? "border-white shadow-[0_0_12px_currentColor]" : "border-dashed border-slate-300 bg-slate-100"}`}
      style={got ? { background: color, color } : undefined}
    >
      {got ? <span className="font-black text-white">{children}</span> : null}
    </span>
  );
}

/** One bay (or deck) on the map. `lock` — why it is closed; null when it is open. */
export function StationCard({
  to,
  emoji,
  kicker,
  name,
  text,
  prize,
  lock,
  passed,
  total,
}: {
  to: string;
  emoji: string;
  kicker: string;
  name: string;
  text: string;
  prize: ReactNode;
  lock: string | null;
  passed: number;
  total: number;
}) {
  const inner = (
    <>
      <div className="mb-2 flex items-start justify-between gap-2">
        <span className="text-4xl">{emoji}</span>
        {prize}
      </div>
      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">{kicker}</p>
      <h3 className="text-lg font-extrabold leading-tight text-slate-800">{name}</h3>
      <p className="mt-1 text-sm text-slate-500">{text}</p>
      <div className="mt-3 text-sm font-bold">
        {lock !== null ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-slate-400">
            <Lock className="h-3.5 w-3.5" strokeWidth={2.5} /> {lock}
          </span>
        ) : (
          <span className="text-violet-600">
            {passed} из {total} уровней {passed === total ? "✓" : "→"}
          </span>
        )}
      </div>
    </>
  );
  return lock === null ? (
    <Link to={to} className={`${CARD} border-violet-200 bg-white/95 shadow-sm hover:-translate-y-1 hover:border-violet-400`}>
      {passed === 0 && <span className="absolute right-3 top-14 rounded-full bg-amber-400 px-2 py-0.5 text-xs font-extrabold text-white">Новое!</span>}
      {inner}
    </Link>
  ) : (
    <div className={`${CARD} border-slate-200 bg-white/60 opacity-70`} aria-disabled="true">
      {inner}
    </div>
  );
}

/** The finale in the middle of the map: opens when every prize is collected. */
export function SealedFinale({
  to,
  open,
  kicker,
  icon,
  left,
  right,
  text,
  className = "",
}: {
  to: string;
  open: boolean;
  kicker: string;
  icon: string;
  left: ReactNode;
  right: ReactNode;
  text: string;
  className?: string;
}) {
  const cls = `relative block overflow-hidden rounded-3xl border-2 border-indigo-300 bg-gradient-to-br from-indigo-950 via-violet-900 to-fuchsia-900 p-5 text-center text-white ${className} ${
    open ? "cursor-pointer shadow-[0_0_40px_rgb(236_72_153/0.45)] transition hover:-translate-y-1" : "cursor-default"
  }`;
  const inner = (
    <>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgb(255_255_255/0.18),transparent_60%)]" />
      <p className="relative text-xs font-extrabold uppercase tracking-[0.2em] text-violet-200">{kicker}</p>
      <div className="relative my-3 flex items-center justify-center gap-2 sm:gap-3">
        {left}
        <span
          className={`mx-1 flex h-16 w-16 items-center justify-center rounded-2xl border-2 text-3xl ${
            open ? "animate-pulse border-pink-300 bg-pink-500/30" : "border-violet-300/60 bg-white/10"
          }`}
        >
          {icon}
        </span>
        {right}
      </div>
      <p className="relative text-sm text-violet-100">{text}</p>
    </>
  );
  return open ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <div className={cls} aria-disabled="true">
      {inner}
    </div>
  );
}

export type PathLevel = { id: string; title: string; boss?: boolean; open: boolean; stars: number; to: string; note?: string };

/** The path of levels: a zigzag of round stops. */
export function LevelPath({ levels }: { levels: PathLevel[] }) {
  return (
    <ol className="mx-auto flex max-w-md flex-col gap-3">
      {levels.map((l, i) => {
        const node = (
          <>
            <span
              className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-b-4 text-2xl font-black ${
                !l.open
                  ? "border-slate-300 bg-slate-200 text-slate-400"
                  : l.boss
                    ? "border-amber-600 bg-gradient-to-br from-amber-300 to-orange-500 text-white"
                    : "border-violet-700 bg-gradient-to-br from-violet-400 to-fuchsia-500 text-white"
              } ${l.open && l.stars === 0 ? "ring-4 ring-amber-300 ring-offset-2 animate-pulse" : ""}`}
            >
              {!l.open ? "🔒" : l.boss ? "👑" : i + 1}
            </span>
            <span className="min-w-0">
              <span className={`block font-extrabold ${l.open ? "text-slate-800" : "text-slate-400"}`}>{l.title}</span>
              <span className="mt-0.5 flex gap-0.5">
                {[1, 2, 3].map((n) => (
                  <Star key={n} className={`h-4 w-4 ${n <= l.stars ? "text-amber-400" : "text-slate-300"}`} fill="currentColor" strokeWidth={1.5} />
                ))}
                {l.note && <span className="ml-1 text-sm">{l.note}</span>}
              </span>
            </span>
          </>
        );
        const cls = `flex items-center gap-4 rounded-3xl border-2 p-3 ${i % 2 ? "ml-10 sm:ml-20" : "mr-10 sm:mr-20"}`;
        return (
          <li key={l.id}>
            {l.open ? (
              <Link to={l.to} className={`${cls} border-violet-200 bg-white/95 transition hover:-translate-y-0.5 hover:border-violet-400`}>
                {node}
              </Link>
            ) : (
              <div className={`${cls} border-slate-200 bg-white/50`} aria-disabled="true">
                {node}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
