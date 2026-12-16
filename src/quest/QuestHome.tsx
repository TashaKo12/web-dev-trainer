import { useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, Star, X } from "lucide-react";
import { BAYS, DIARY, HEART, PROLOGUE, STATION_BAYS } from "./data";
import { Dialogue } from "./Dialogue";
import { PixelFigure } from "../components/PixelBuddy";
import { bayDone, bayOpen, markPrologue, useQuest } from "./progress";
import { CatalogBanner } from "../components/CatalogBanner";
import { PrizeSlot, SealedFinale, StationCard } from "./StationParts";

// «Тайна станции»: the station map is the main menu of the quest.

/** The invitation to the quest on the home page. */
export function QuestBanner() {
  return (
    <Link to="/quest" className="quest-banner group">
      <span className="pixel-bot quest-bot quest-banner-bot" data-mood="wink">
        <PixelFigure />
      </span>
      <span className="relative min-w-0 flex-1">
        <span className="block text-xl font-extrabold sm:text-2xl">Тайна станции</span>
        <span className="mt-1 block text-sm text-violet-100">Собирай программу из блоков и веди Пикселя по станции.</span>
      </span>
      <span className="relative hidden text-3xl sm:block">→</span>
    </Link>
  );
}

export function QuestHome() {
  const save = useQuest();
  const [prologue, setPrologue] = useState(!save.prologue);
  const [diaryOpen, setDiaryOpen] = useState(false);

  if (prologue)
    return (
      <div className="py-4">
        <h1 className="mb-8 text-center text-3xl font-extrabold text-slate-800 sm:text-4xl dark:text-slate-100">Тайна станции</h1>
        <Dialogue
          lines={PROLOGUE}
          doneLabel="Помочь Пикселю!"
          onDone={() => {
            markPrologue();
            setPrologue(false);
          }}
        />
      </div>
    );

  const allLevels = BAYS.flatMap((b) => b.levels);
  const stars = allLevels.reduce((s, l) => s + (save.stars[l.id] ?? 0), 0);
  const keys = STATION_BAYS.filter((b) => bayDone(save, b.id)).length;
  const bays = STATION_BAYS;
  const heartOpen = bayOpen(save, HEART.id);
  const heartDone = bayDone(save, HEART.id);

  const keySlot = (b: (typeof bays)[number], size?: string) => (
    <PrizeSlot key={b.id} color={b.key.color} got={bayDone(save, b.id)} size={size}>
      🔑
    </PrizeSlot>
  );
  const bayCard = (b: (typeof bays)[number]) => (
    <StationCard
      key={b.id}
      to={`/quest/${b.id}`}
      emoji={b.emoji}
      kicker={`Отсек ${b.id}`}
      name={b.name}
      text={bayDone(save, b.id) ? `Починен! ${b.key.name} у тебя.` : b.trouble}
      prize={keySlot(b)}
      lock={bayOpen(save, b.id) ? null : `Сначала почини отсек ${b.id - 1}`}
      passed={b.levels.filter((l) => (save.stars[l.id] ?? 0) > 0).length}
      total={b.levels.length}
    />
  );

  return (
    <div>
      <CatalogBanner image="quest"
        icon="🛰️"
        kicker="Программирование (1 ступень)"
        title="Тайна станции"
        note="Помоги Пикселю починить станцию, собрать шесть Ключей-Кристаллов и узнать, что спрятала Создательница."
      />

      <div className="mb-6 flex flex-wrap justify-center gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">🔑 Ключи: {keys} из 6</span>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">
          <Star className="h-4 w-4 text-amber-400" fill="currentColor" strokeWidth={1.5} /> {stars} из {allLevels.length * 3}
        </span>
        <span className="rounded-full bg-white/90 px-4 py-2 text-slate-700 shadow-sm">💎 Кристаллы: {save.crystals.length}</span>
        <button type="button" onClick={() => setDiaryOpen(true)} className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-4 py-2 text-amber-800 shadow-sm hover:bg-amber-200">
          <BookOpen className="h-4 w-4" strokeWidth={2.2} /> Дневник: {save.diary.length} из 6
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {bays.slice(0, 3).map(bayCard)}

        {/* the Heart of the Station: opens with all six keys */}
        <SealedFinale
          className="sm:col-span-3"
          to={`/quest/${HEART.id}`}
          open={heartOpen}
          kicker="Сердце станции"
          icon={heartDone ? "💜" : heartOpen ? "🔓" : "🔒"}
          left={STATION_BAYS.slice(0, 3).map((b) => keySlot(b, "h-9 w-9"))}
          right={STATION_BAYS.slice(3, 6).map((b) => keySlot(b, "h-9 w-9"))}
          text={
            heartDone
              ? "Сердце станции открыто! Нажми, чтобы снова увидеть секрет и свой диплом."
              : heartOpen
                ? "Все шесть ключей собраны! Нажми — и открой Сердце станции."
                : "Здесь Создательница спрятала самое важное. Дверь откроют шесть ключей."
          }
        />

        {bays.slice(3).map(bayCard)}
      </div>

      {/* the second station: commands written as words */}
      <Link
        to={heartDone ? "/beacon" : "/quest"}
        onClick={(e) => !heartDone && e.preventDefault()}
        aria-disabled={!heartDone}
        className={`relative mt-6 flex flex-wrap items-center gap-4 overflow-hidden rounded-3xl border-2 border-amber-300/70 bg-gradient-to-br from-[#0b1026] via-[#1e1b4b] to-[#312e81] p-5 text-white ${
          heartDone ? "cursor-pointer shadow-[0_0_40px_rgb(250_204_21/0.35)] transition hover:-translate-y-1" : "cursor-default opacity-80"
        }`}
      >
        <span className="text-5xl">{heartDone ? "🗼" : "🔒"}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold uppercase tracking-[0.2em] text-amber-200">Вторая станция</span>
          <span className="block text-xl font-extrabold">Станция «Маяк»: пишем команды словами</span>
          <span className="mt-1 block text-sm text-indigo-100">
            {heartDone ? "Новая история: зажги огни космического маяка. Здесь нет блоков — только код!" : "Откроется, когда ты откроешь Сердце станции."}
          </span>
        </span>
      </Link>

      <div className="mt-8 flex justify-center">
        <button type="button" onClick={() => setPrologue(true)} className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-slate-400 hover:text-violet-600">
          <span className="pixel-bot quest-bot inline-block h-6" data-mood="wink">
            <PixelFigure />
          </span>
          Посмотреть начало истории ещё раз
        </button>
      </div>

      {diaryOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm" onClick={() => setDiaryOpen(false)}>
          <div className="animate-fade-in max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-amber-50 p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-amber-900">📖 Дневник Создательницы</h2>
              <button type="button" onClick={() => setDiaryOpen(false)} className="rounded-full p-1.5 text-amber-700 hover:bg-amber-100" aria-label="Закрыть">
                <X className="h-5 w-5" strokeWidth={2.5} />
              </button>
            </div>
            <div className="space-y-3">
              {Array.from({ length: 6 }, (_, i) => {
                const id = Object.keys(DIARY)[i];
                const found = id && save.diary.includes(id);
                return found ? (
                  <div key={i} className="rounded-2xl border border-amber-200 bg-white/70 p-3">
                    <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-amber-700">{DIARY[id].title}</p>
                    <p className="font-serif italic text-slate-700">{DIARY[id].text}</p>
                  </div>
                ) : (
                  <div key={i} className="rounded-2xl border-2 border-dashed border-amber-200 p-3 text-sm font-semibold text-amber-700/60">
                    Страница {i + 1} ещё не найдена. Ищи 📜 на уровнях!
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
