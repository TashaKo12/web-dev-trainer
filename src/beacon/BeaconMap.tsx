import { BookOpen, Star } from "lucide-react";
import { createStarStore } from "../lib/gameStars";
import { BannerFrame } from "../components/CatalogBanner";
import { PrizeSlot, SealedFinale, StationCard } from "../quest/StationParts";
import { ALL_LEVELS, DECKS, type Deck } from "./data";

// The map of the second station: the same cards as the first one has. Shown on the common map and on the page of the lighthouse.

export const beaconStars = createStarStore("wdt:beacon", "beacon", () => ALL_LEVELS.map((l) => l.id));

export const FINALE_BAY = 7; // the Heart of the first station: the lighthouse is seen from there
export const FINALE = DECKS[DECKS.length - 1];
const LETTER_DECKS = DECKS.filter((d) => d !== FINALE);
export const deckDone = (stars: Record<string, number>, d: Deck) => d.levels.every((l) => (stars[l.id] ?? 0) > 0);
export const levelOpen = (stars: Record<string, number>, i: number) => i === 0 || (stars[ALL_LEVELS[i - 1].id] ?? 0) > 0;
export const deckOpen = (stars: Record<string, number>, d: Deck) => levelOpen(stars, ALL_LEVELS.indexOf(d.levels[0]));

/** closed — the first station is not finished yet: every deck is locked. */
export function BeaconMap({ onLanguage, closed = false }: { onLanguage: () => void; closed?: boolean }) {
  const save = beaconStars.use();
  const total = ALL_LEVELS.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const letters = LETTER_DECKS.filter((d) => deckDone(save.stars, d)).length;
  const finaleOpen = !closed && deckOpen(save.stars, FINALE);
  const finaleDone = deckDone(save.stars, FINALE);
  const letterSlot = (d: Deck, size?: string) => (
    <PrizeSlot key={d.id} color="#f59e0b" got={deckDone(save.stars, d)} size={size}>
      {d.letter}
    </PrizeSlot>
  );
  const deckCard = (d: Deck) => (
    <StationCard
      key={d.id}
      to={`/beacon/${d.id}`}
      emoji={d.emoji}
      kicker={`Палуба ${d.id}`}
      name={d.name}
      text={deckDone(save.stars, d) ? `Починена! На башне горит «${d.letter}».` : d.about}
      prize={letterSlot(d)}
      lock={closed && d.id === 1 ? "Сначала открой Сердце станции" : !closed && deckOpen(save.stars, d) ? null : `Сначала почини палубу ${d.id - 1}`}
      passed={d.levels.filter((l) => (save.stars[l.id] ?? 0) > 0).length}
      total={d.levels.length}
    />
  );

  return (
    <div>
      <BannerFrame>
        <div className="flex items-center justify-center gap-5 px-6 py-6 text-white sm:gap-8 sm:py-9">
          <span className="text-6xl sm:text-8xl" aria-hidden="true">
            🗼
          </span>
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-violet-100">Вторая станция</p>
            <h2 className="text-3xl font-extrabold leading-tight sm:text-5xl">Станция «Маяк»</h2>
            <p className="mt-2 text-sm font-semibold text-violet-100 sm:text-base">Пиши команды словами и зажги огни маяка.</p>
          </div>
        </div>
      </BannerFrame>

      <div className="mb-6 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          🔤 Буквы: {letters} из {LETTER_DECKS.length}
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {total} из {ALL_LEVELS.length * 3}
        </span>
        {!closed && (
          <button type="button" onClick={onLanguage} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-4 py-2 text-amber-800 shadow-sm hover:bg-amber-200">
            <BookOpen className="h-4 w-4" strokeWidth={2.2} /> Язык маяка: все команды
          </button>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {LETTER_DECKS.slice(0, 2).map(deckCard)}
        <SealedFinale
          className="sm:col-span-2"
          to={`/beacon/${FINALE.id}`}
          open={finaleOpen}
          kicker={FINALE.name}
          icon={finaleDone ? "🗼" : finaleOpen ? "🔓" : "🔒"}
          left={LETTER_DECKS.slice(0, 2).map((d) => letterSlot(d, "h-9 w-9"))}
          right={LETTER_DECKS.slice(2).map((d) => letterSlot(d, "h-9 w-9"))}
          text={
            finaleDone
              ? "Маяк горит! Нажми, чтобы снова зажечь большой огонь или узнать секрет маяка."
              : finaleOpen
                ? "Все буквы горят! Нажми — и зажги большой огонь маяка."
                : "Здесь спит большой огонь маяка. Он проснётся, когда загорятся все четыре буквы."
          }
        />
        {LETTER_DECKS.slice(2).map(deckCard)}
      </div>
    </div>
  );
}
