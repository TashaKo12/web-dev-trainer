import { BookOpen, Star } from "lucide-react";
import { createStarStore } from "../lib/gameStars";
import { BannerFrame } from "../components/CatalogBanner";
import { PrizeSlot, SealedFinale, StationCard } from "../quest/StationParts";
import { bayDone, useQuest } from "../quest/progress";
import { STATIONS, type Deck, type Station } from "./data";

// The map of a station with written commands: the same cards as the first station has.
// Shown on the common map and on the station's own page.

type Stars = Record<string, number>;
export const levelsOf = (s: Station) => s.decks.flatMap((d) => d.levels);
export const finaleOf = (s: Station) => s.decks[s.decks.length - 1];
export const stationStars = Object.fromEntries(STATIONS.map((s) => [s.id, createStarStore(s.storageKey, s.id, () => levelsOf(s).map((l) => l.id))])) as Record<
  Station["id"],
  ReturnType<typeof createStarStore>
>;

export const deckDone = (stars: Stars, d: Deck) => d.levels.every((l) => (stars[l.id] ?? 0) > 0);
export const levelOpen = (s: Station, stars: Stars, i: number) => i === 0 || (stars[levelsOf(s)[i - 1].id] ?? 0) > 0;
export const deckOpen = (s: Station, stars: Stars, d: Deck) => levelOpen(s, stars, levelsOf(s).indexOf(d.levels[0]));

const HEART_BAY = 7; // the Heart of the first station: the lighthouse is seen from there

/** A station opens when the one before it is finished. */
export function useStationOpen(station: Station) {
  const quest = useQuest();
  const before = STATIONS[STATIONS.indexOf(station) - 1];
  const save = stationStars[(before ?? station).id].use();
  return before ? deckDone(save.stars, finaleOf(before)) : bayDone(quest, HEART_BAY);
}

export function StationMap({ station, onLanguage }: { station: Station; onLanguage: () => void }) {
  const save = stationStars[station.id].use();
  const closed = !useStationOpen(station);
  const levels = levelsOf(station);
  const finale = finaleOf(station);
  const decks = station.decks.filter((d) => d !== finale);
  const total = levels.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const prizes = decks.filter((d) => deckDone(save.stars, d)).length;
  const finaleOpen = !closed && deckOpen(station, save.stars, finale);
  const finaleDone = deckDone(save.stars, finale);
  const slot = (d: Deck, size?: string) => (
    <PrizeSlot key={d.id} color={station.prizeColor} got={deckDone(save.stars, d)} size={size}>
      {d.letter}
    </PrizeSlot>
  );
  const deckCard = (d: Deck) => (
    <StationCard
      key={d.id}
      to={`/${station.id}/${d.id}`}
      emoji={d.emoji}
      kicker={`${station.part} ${d.id}`}
      name={d.name}
      text={deckDone(save.stars, d) ? station.repaired(d.letter) : d.about}
      prize={slot(d)}
      lock={closed && d.id === 1 ? station.closed.first : !closed && deckOpen(station, save.stars, d) ? null : `${station.before} ${d.id - 1}`}
      passed={d.levels.filter((l) => (save.stars[l.id] ?? 0) > 0).length}
      total={d.levels.length}
    />
  );

  return (
    <div>
      <BannerFrame>
        <div className="flex items-center justify-center gap-5 px-6 py-6 text-white sm:gap-8 sm:py-9">
          <span className="text-6xl sm:text-8xl" aria-hidden="true">
            {station.emoji}
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-violet-100">{station.kicker}</p>
            <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">{station.title}</h2>
            <p className="mt-2 text-sm font-semibold text-violet-100 sm:text-base">{station.note}</p>
          </div>
        </div>
      </BannerFrame>

      <div className="mb-6 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          {station.prizes}: {prizes} из {decks.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {total} из {levels.length * 3}
        </span>
        {!closed && (
          <button type="button" onClick={onLanguage} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-4 py-2 text-amber-800 shadow-sm hover:bg-amber-200">
            <BookOpen className="h-4 w-4" strokeWidth={2.2} /> {station.languageLabel}
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {decks.slice(0, 2).map(deckCard)}
        <SealedFinale
          className="sm:col-span-2"
          to={`/${station.id}/${finale.id}`}
          open={finaleOpen}
          kicker={finale.name}
          icon={finaleDone ? finale.emoji : finaleOpen ? "🔓" : "🔒"}
          left={decks.slice(0, 2).map((d) => slot(d, "h-9 w-9"))}
          right={decks.slice(2).map((d) => slot(d, "h-9 w-9"))}
          text={finaleDone ? station.finale.done : finaleOpen ? station.finale.open : station.finale.closed}
        />
        {decks.slice(2).map(deckCard)}
      </div>
    </div>
  );
}
