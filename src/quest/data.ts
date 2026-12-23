import { prog, rep, type Dir, type Program, type Tool } from "./engine";
import { MORE_BAYS, MORE_DIARY } from "./bays456";

// «Тайна станции»: the story, the bays of the station and their levels (for children 7–9).

export type Speaker = "pixel" | "bolt" | "station" | "note";
export type Line = { who: Speaker; text: string };

export type Level = {
  id: string;
  title: string;
  map: string[];
  /** Other versions of the same level (gates open or closed, tunnels of another length): the program must pass them all. */
  variants?: string[][];
  dir: Dir;
  blocks: Tool[];
  /** What Bolt says before the level. */
  intro: string;
  hint: string;
  boss?: boolean;
  /** A dark mine: only the cells next to Pixel and the ones he has passed are visible. */
  fog?: boolean;
  /**
   * For levels with loops, conditions or Pixel's own command: the shortest solution in blocks (checked by a script).
   * Its block count is the goal for the second star. Without it, the goal is the shortest plain program.
   */
  solution?: Program;
  /** Blocks that already stand in the program: the first levels where «Если» appears in a new way. */
  starter?: Program;
};

export type Bay = {
  id: number;
  name: string;
  emoji: string;
  key: { name: string; color: string };
  /** What is broken here — one line for the station map. */
  trouble: string;
  /** The exit cell on the map. */
  exit: string;
  /** What the "G" items look like here (gears by default). */
  item?: string;
  intro: Line[];
  outro: Line[];
  levels: Level[];
  /** The Heart of the Station: opens with all six keys and ends the story. */
  finale?: boolean;
};

/** All maps of a level: the main one and its variants. */
export const mapsOf = (l: Level) => [l.map, ...(l.variants ?? [])];

export const PROLOGUE: Line[] = [
  { who: "station", text: "Перезагрузка… Робот П-1 по имени Пиксель — включён." },
  { who: "pixel", text: "Где я? Тут так темно и тихо…" },
  { who: "bolt", text: "Ну наконец-то проснулся! Я Болтик, уборщик. Сто лет тут один пыль гоняю." },
  { who: "bolt", text: "Создательница пропала. Она построила эту станцию — и тебя. А тебе оставила записку." },
  {
    who: "note",
    text: "Пиксель, я спрятала самое важное в Сердце Станции. Дверь откроют шесть Ключей-Кристаллов. Их получит тот, кто научится думать как программист. Я в тебя верю.",
  },
  { who: "pixel", text: "Думать как программист? А как это?" },
  { who: "bolt", text: "Это значит — давать точные команды. Эй, ты, там, за экраном! Помоги-ка ему." },
];

export const DIARY: Record<string, { title: string; text: string }> = {
  "1-6": {
    title: "Запись 1",
    text: "Сегодня я собрала П-1. Он смешной: путает, где лево, а где право. Надеюсь, однажды он справится сам — без меня.",
  },
  "2-6": {
    title: "Запись 2",
    text: "Растениям нужна вода, а роботам — команды. Но чтобы стать кем-то большим, нужно научиться самому. Поэтому я спрячусь. Ненадолго. Я буду рядом.",
  },
  "3-6": {
    title: "Запись 3",
    text: "Я оставила подсказки на каждом шагу. Если Пиксель их находит — значит, кто-то ему помогает. Интересно, кто ты? Наверное, ты очень умный.",
  },
  ...MORE_DIARY,
};

const MOVE: Tool[] = ["F", "L", "R"];
const GARDEN: Tool[] = ["F", "L", "R", "W"];
const FACTORY: Tool[] = ["F", "L", "R", "loop"];

export const BAYS: Bay[] = [
  {
    id: 1,
    name: "Спальный модуль",
    emoji: "🛏️",
    key: { name: "Ключ Шага", color: "#ef4444" },
    trouble: "Пиксель забыл, как ходить",
    exit: "🚪",
    intro: [
      { who: "pixel", text: "Ой! Мои ноги не слушаются…" },
      { who: "bolt", text: "После долгого сна программа ходьбы стёрлась. Соберём её заново из блоков!" },
      { who: "bolt", text: "Запомни главное: робот делает ТОЛЬКО то, что написано. И строго по порядку." },
    ],
    outro: [
      { who: "station", text: "Спальный модуль починен. Выдан Ключ Шага." },
      { who: "pixel", text: "Я хожу! Я правда хожу! Ура!" },
      { who: "bolt", text: "Не зазнавайся. В Оранжерее беда — растения сохнут." },
    ],
    levels: [
      { id: "1-1", title: "Первые шаги", map: ["S..F"], dir: 1, blocks: ["F"], intro: "Дверь совсем рядом. Сколько раз шагнуть вперёд?", hint: "Посчитай клетки до двери: каждый блок «Вперёд» — одна клетка." },
      { id: "1-2", title: "Блестяшка", map: ["S.*..F"], dir: 1, blocks: ["F"], intro: "Видишь кристалл? Подбери его по дороге — пригодится!", hint: "Кристалл лежит прямо на пути. Просто шагай до двери." },
      { id: "1-3", title: "Первый поворот", map: ["S.#", ".*#", "..F"], dir: 1, blocks: MOVE, intro: "Тут стена. Придётся повернуть! Поворот не двигает робота — он просто разворачивается на месте.", hint: "Сначала шаг вперёд, потом поворот направо — и вниз." },
      { id: "1-4", title: "Налево!", map: ["#.F", "#*.", "S.."], dir: 1, blocks: MOVE, intro: "Теперь поворот в другую сторону. Смотри, куда смотрит Пиксель, — стрелочка рядом с ним.", hint: "Шаг вперёд, поворот налево, два шага вверх, поворот направо." },
      { id: "1-5", title: "Змейка", map: ["S..#", "##.#", "F*.."], dir: 1, blocks: MOVE, intro: "Дорожка петляет, как змейка. Не запутайся в поворотах!", hint: "Иди вправо до стены, потом вниз, потом налево к двери." },
      { id: "1-6", title: "Записка за тумбочкой", map: ["S.#.", "#.*D", "##.F"], dir: 1, blocks: MOVE, intro: "Кажется, за тумбочкой лежит листок. Может, это от Создательницы?", hint: "Шаг, поворот направо, шаг, поворот налево — и прямо через кристалл к листку. Дверь будет под ним." },
      { id: "1-7", title: "Лабиринт тумбочек", map: ["S.##", "#.*.", "##.#", "F*.#"], dir: 1, blocks: MOVE, intro: "Тумбочки стоят как попало. Найди дорогу к двери и не забудь кристаллы.", hint: "Иди лесенкой: шаг, поворот, шаг, поворот… Тупик справа — ловушка, туда не ходи." },
      { id: "1-8", title: "Дверь модуля", map: ["S..*", "###.", "*...", "F###"], dir: 1, blocks: MOVE, intro: "Последняя дверь модуля! Дорога закручена спиралью — собери оба кристалла.", hint: "Вправо до конца, вниз, налево по нижнему коридору — и вниз к двери.", boss: true },
    ],
  },
  {
    id: 2,
    name: "Оранжерея",
    emoji: "🌱",
    key: { name: "Ключ Дела", color: "#f97316" },
    trouble: "Ростки сохнут без воды",
    exit: "🚪",
    intro: [
      { who: "bolt", text: "Садовые роботы сломались, и ростки сохнут. Научу тебя новой команде — «Полить»." },
      { who: "bolt", text: "Встань на клетку с ростком и полей. А когда польёшь всё — иди к выходу." },
      { who: "pixel", text: "Поливать можно только там, где растёт росток. Понял!" },
    ],
    outro: [
      { who: "station", text: "Оранжерея цветёт. Выдан Ключ Дела." },
      { who: "pixel", text: "Смотри, какие цветы! Это мы их спасли." },
      { who: "bolt", text: "Дальше — Конвейер. Там весь цех засыпан деталями. Вперёд!" },
    ],
    levels: [
      { id: "2-1", title: "Первый росток", map: ["S.P.F"], dir: 1, blocks: GARDEN, intro: "Дойди до ростка, полей его — и к выходу.", hint: "Два шага, «Полить», ещё два шага." },
      { id: "2-2", title: "Два ростка", map: ["SP.P.F"], dir: 1, blocks: GARDEN, intro: "Ростков уже два. Не пропусти ни одного!", hint: "Полей каждый росток, когда встанешь на него." },
      { id: "2-3", title: "Грядка за углом", map: ["S.#", "#P.", "#.P", "#.F"], dir: 1, blocks: GARDEN, intro: "Ростки спрятались за углом. Поливай каждый, когда встанешь на него.", hint: "Шаг, направо, шаг — полей. Потом налево, шаг, направо, шаг — полей. И к выходу." },
      { id: "2-4", title: "Кристалл и полив", map: ["S*P#", "##.#", "F.P."], dir: 1, blocks: GARDEN, intro: "Тут и кристалл, и ростки. Собери всё!", hint: "Вправо через кристалл к ростку, вниз ко второму ростку — и налево к выходу." },
      { id: "2-5", title: "Теплица", map: ["FS.", "P#.", "*#P", "..."], dir: 1, blocks: GARDEN, intro: "Теплица круглая, как бублик. Обойди её по кругу — выход окажется рядом со стартом!", hint: "Шаг вправо и вниз по правой стороне, потом налево по низу и вверх по левой стороне." },
      { id: "2-6", title: "Дневник садовника", map: ["SP.D", "#.#.", "F.P*"], dir: 1, blocks: GARDEN, intro: "Говорят, Создательница часто бывала здесь. Вдруг она снова что-то оставила?", hint: "Полей первый росток, дойди до листка в углу, спустись вниз и иди налево к выходу." },
      { id: "2-7", title: "Сломанный разбрызгиватель", map: ["S.P.", "#.#P", "FP*."], dir: 1, blocks: GARDEN, intro: "Разбрызгиватель сломан — три ростка придётся поливать вручную.", hint: "Иди по кругу по часовой стрелке и поливай каждый росток на пути." },
      { id: "2-8", title: "Спасти оранжерею", map: ["SP..", "##.P", "P*..", "F###"], dir: 1, blocks: GARDEN, intro: "Последние ростки! Спаси оранжерею — и Ключ Дела твой.", hint: "Полей первый росток, иди змейкой вправо и вниз, потом налево по нижнему коридору.", boss: true },
    ],
  },
  {
    id: 3,
    name: "Конвейер",
    emoji: "⚙️",
    key: { name: "Ключ Повтора", color: "#eab308" },
    trouble: "Детали рассыпались по всему цеху",
    exit: "🚪",
    intro: [
      { who: "pixel", text: "Ого, сколько деталей! Они рассыпались по всему цеху." },
      { who: "bolt", text: "Конвейер встал. Собери все детали ⚙️ — и он снова заработает." },
      {
        who: "bolt",
        text: "А чтобы не нажимать «Вперёд» сто раз, держи новый блок — «Повтори». Положи внутрь команды, выбери, сколько раз, — и Пиксель повторит их сам.",
      },
    ],
    outro: [
      { who: "station", text: "Конвейер запущен. Выдан Ключ Повтора." },
      { who: "pixel", text: "Повторять — совсем не скучно, когда за тебя повторяет программа!" },
      { who: "bolt", text: "Дальше — Лабиринт охраны. Его двери пока заперты: станция копит энергию. Скоро откроем!" },
    ],
    levels: [
      {
        id: "3-1",
        title: "Длинная лента",
        map: ["S.G.G.GF"],
        dir: 1,
        blocks: ["F", "loop"],
        intro: "Лента длинная-длинная. Возьми блок «Повтори», положи в него «Вперёд» и выбери, сколько раз шагнуть.",
        hint: "Нажми «Повтори», потом «Вперёд» — он попадёт внутрь. Кнопками − и + поставь 7.",
        solution: prog([rep(7, "F")]),
      },
      {
        id: "3-2",
        title: "Лента с поворотом",
        map: ["S.G.G.", "#####G", "#####.", "#####F"],
        dir: 1,
        blocks: FACTORY,
        intro: "Лента поворачивает вниз. Два повтора и поворот между ними!",
        hint: "Повтори 5 раз «Вперёд», потом «Направо» (нажми на программу, чтобы выйти из повтора), и ещё один повтор вниз.",
        solution: prog([rep(5, "F"), "R", rep(3, "F")]),
      },
      {
        id: "3-3",
        title: "Ступеньки",
        map: ["S###", ".G##", "#.G#", "##.F"],
        dir: 2,
        blocks: FACTORY,
        intro: "Ступеньки одинаковые — значит, и команды для них одни и те же. Найди, что повторяется!",
        hint: "Одна ступенька: вперёд, налево, вперёд, направо. Повтори её 3 раза.",
        solution: prog([rep(3, "F", "L", "F", "R")]),
      },
      {
        id: "3-4",
        title: "Квадратный цех",
        map: ["S..G", "F##.", ".##.", "G..G"],
        dir: 1,
        blocks: FACTORY,
        intro: "Детали лежат по углам цеха. Обойди его по кругу — у квадрата все стороны одинаковые!",
        hint: "Одна сторона: три шага вперёд и поворот направо. Повтори 4 раза.",
        solution: prog([rep(4, "F", "F", "F", "R")]),
      },
      {
        id: "3-5",
        title: "Лесенка вверх",
        map: ["##.F", "#.G#", ".G##", "S###"],
        dir: 0,
        blocks: FACTORY,
        intro: "Теперь лесенка ведёт вверх. Посмотри, куда смотрит Пиксель!",
        hint: "Одна ступенька: вперёд, направо, вперёд, налево. Повтори 3 раза.",
        solution: prog([rep(3, "F", "R", "F", "L")]),
      },
      {
        id: "3-6",
        title: "Склад запчастей",
        map: ["S.G.###", "###.###", "###G###", "###..DF"],
        dir: 1,
        blocks: FACTORY,
        intro: "Лента идёт уступом: вправо, вниз и снова вправо. А на складе кто-то оставил листок. Почерк знакомый…",
        hint: "Три повтора по 3 шага. После первого — «Направо», после второго — «Налево».",
        solution: prog([rep(3, "F"), "R", rep(3, "F"), "L", rep(3, "F")]),
      },
      {
        id: "3-7",
        title: "Между ящиками",
        map: [".......*.", "S#G#G#G#F"],
        dir: 1,
        blocks: FACTORY,
        intro: "Дорогу перегородили ящики, а детали застряли между ними. Перебирайся через каждый ящик и спускайся за деталью!",
        hint: "Один ящик: налево, вперёд, направо, вперёд, вперёд, направо, вперёд, налево. Повтори столько раз, сколько ящиков.",
        solution: prog([rep(4, "L", "F", "R", "F", "F", "R", "F", "L")]),
      },
      {
        id: "3-8",
        title: "Запуск конвейера",
        map: ["S.G.G", "####.", "####G", "FG*.."],
        dir: 1,
        blocks: FACTORY,
        intro: "Последние детали — и конвейер оживёт! Тут понадобятся сразу три повтора.",
        hint: "Повтори 4 шага вправо, поверни, повтори 3 шага вниз, поверни, повтори 4 шага налево.",
        boss: true,
        solution: prog([rep(4, "F"), "R", rep(3, "F"), "R", rep(4, "F")]),
      },
    ],
  },
  ...MORE_BAYS,
];

/** The six bays on the station map (the Heart of the Station is drawn separately). */
export const STATION_BAYS = BAYS.filter((b) => !b.finale);
export const HEART = BAYS.find((b) => b.finale)!;

export const findLevel = (id: string) => {
  for (const bay of BAYS) {
    const i = bay.levels.findIndex((l) => l.id === id);
    if (i >= 0) return { bay, level: bay.levels[i], index: i };
  }
  return null;
};
