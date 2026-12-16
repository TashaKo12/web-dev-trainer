import type { GameTheory } from "../components/GameTheory";
import type { Line } from "../quest/data";
import { feelsButton, runProgram, blocksUsed, solve, type Block, type End, type Item, type Part, type PartState, type Setup, type Wire } from "./circuit";

// «Искра: почини робота» — a small course about electricity (1 ступень). Bolt was hit by a storm: the child repairs
// his eyes, voice, wheels and nerves by joining circuits, and in the end writes a program for his brain.

export type Test = { /** Switches and buttons for this check. */ set?: Record<string, boolean>; want: Record<string, "ok" | "off"> };

export type SparkLevel = {
  id: string;
  title: string;
  intro: string;
  hint: string;
  parts: Part[];
  wires?: Wire[];
  /** Things to put into the empty place. */
  tray?: string[];
  /** How many wires the child may add (when it matters). */
  maxWires?: number;
  tests?: Test[];
  /** Levels with the controller: what must be on in every second, and when the button is pressed. */
  show?: { ticks: Record<string, (0 | 1)[]>; press?: (0 | 1)[]; need?: ("repeat" | "if")[]; /** «включи …» */ outs: Partial<Record<"1" | "2", string>> };
  solution: { wires?: [End, End][]; cells?: Record<string, number>; ohms?: Record<string, number>; items?: Record<string, string>; program?: Block[] };
  boss?: boolean;
};

export type Chapter = {
  id: number;
  name: string;
  emoji: string;
  about: string;
  done: string;
  theory: GameTheory;
  levels: SparkLevel[];
};

export const SPARK_INTRO: Line[] = [
  { who: "pixel", text: "Болтик! Болтик, ты меня слышишь? Он не отвечает…" },
  { who: "station", text: "Во время грозы в робота Болтика попала молния. Его цепи сгорели. Робот выключен." },
  { who: "pixel", text: "Я умею писать программы. Но программа не поможет, если внутри нет тока!" },
  { who: "note", text: "Пиксель, не бойся. Я оставила чертежи Болтика. Почини глаза, голос, колёса и нервы — а потом оживи его мозг. Начни с одной маленькой искры." },
  { who: "pixel", text: "Батарейка есть, провода есть. Поможешь мне? Нужно спасти друга!" },
];

export const SPARK_OUTRO: Line[] = [
  { who: "station", text: "Питание есть. Глаза работают. Колёса работают. Программа запущена." },
  { who: "bolt", text: "А? Что? Кто выключил свет? И почему я такой чистый?" },
  { who: "pixel", text: "Болтик! Ты ожил! Мы починили тебе все-все проводки!" },
  { who: "note", text: "Теперь ты знаешь секрет любого робота. Ток даёт ему силу, а программа говорит, что делать. Одно без другого не работает." },
  { who: "bolt", text: "Я еду! Нажми кнопку ещё разок! Ой, и пыль тут накопилась… Где моя швабра?" },
];

export const SPARK_START: GameTheory = {
  title: "Как чинить Болтика",
  text: [
    "На поле лежат детали. У каждой есть концы — круглые точки. Веди пальцем или мышкой от одной точки к другой, и между ними появится провод. Можно и просто нажать на две точки по очереди.",
    "Провод не там? Нажми на него: он отцепится, упадёт и сам уползёт туда, откуда его вытянули. Успеешь поймать кончик — перетащи его к другой точке. Выключатели и кнопки на поле тоже нажимаются.",
    "Когда по проводу идёт ток, видно бегущие искры. Если что-то сгорит — не страшно: исправь цепь, и деталь заменится сама.",
    "Важное правило безопасности! В игре и дома опыты делают только с батарейками. Розетка — не игрушка: ток в ней очень сильный и опасный для жизни. К розеткам и оголённым проводам не прикасайся, а чинить приборы зови взрослых.",
  ],
  examples: [],
};

export const ITEMS: Item[] = [
  { id: "key", emoji: "🔑", name: "Железный ключ", conducts: true },
  { id: "coin", emoji: "🪙", name: "Монета", conducts: true },
  { id: "spoon", emoji: "🥄", name: "Железная ложка", conducts: true },
  { id: "wood", emoji: "🪵", name: "Деревяшка", conducts: false },
  { id: "duck", emoji: "🦆", name: "Резиновая утка", conducts: false },
  { id: "brick", emoji: "🧱", name: "Кирпичик", conducts: false },
];

const battery = (x: number, y: number, cells = 1, more: Partial<Part> = {}): Part => ({ id: "bat", kind: "battery", name: "батарейка", x, y, cells, ...more });
const lamp = (id: string, name: string, x: number, y: number, more: Partial<Part> = {}): Part => ({ id, kind: "lamp", name, x, y, need: 3, ...more });
const cpu: Part = { id: "cpu", kind: "cpu", name: "мозг", x: 5, y: 4.9 };
const fixed = (...pairs: [End, End][]): Wire[] => pairs.map(([a, b]) => ({ a, b, fixed: true }));
let blockId = 0;
const id = () => `s${++blockId}`;
const on = (pin: "1" | "2"): Block => ({ id: id(), k: "on", pin });
const off = (pin: "1" | "2"): Block => ({ id: id(), k: "off", pin });
const wait = (): Block => ({ id: id(), k: "wait" });
const repeat = (n: number, ...body: Block[]): Block => ({ id: id(), k: "repeat", n, body });
const iff = (body: Block[], other: Block[]): Block => ({ id: id(), k: "if", body, other });

export const CHAPTERS: Chapter[] = [
  {
    id: 1,
    name: "Глаза",
    emoji: "👀",
    about: "Зажги Болтику глаза: собери свою первую цепь.",
    done: "Глаза горят!",
    theory: {
      title: "Ток бегает по кругу",
      text: [
        "Электрический ток — это поток крошечных частиц, электронов. Батарейка толкает их, и они бегут по проводам. По дороге они зажигают лампу.",
        "Главный секрет: току нужен полный круг. Он выходит из одного конца батарейки, проходит через лампу и возвращается в другой конец. Такой круг называется электрической цепью.",
        "Если круг где-то разорван, ток не идёт совсем. Выключатель как раз и разрывает круг, когда нужно погасить свет.",
        "И ещё: нельзя соединять плюс и минус батарейки одним проводом, без лампы. Это короткое замыкание — батарейка сильно нагреется.",
      ],
      examples: [{ note: "Полный круг:", code: "батарейка ➜ провод ➜ лампа ➜ провод ➜ снова батарейка" }],
    },
    levels: [
      {
        id: "1-1",
        title: "Первая искра",
        intro: "Один провод уже на месте. Протяни второй: от свободной точки лампы к свободной точке батарейки.",
        hint: "Веди от правой точки лампы к правой точке батарейки (плюсу).",
        parts: [battery(5, 5), lamp("eye", "глаз", 5, 1.3)],
        wires: fixed(["eye.a", "bat.a"]),
        tests: [{ want: { eye: "ok" } }],
        solution: { wires: [["eye.b", "bat.b"]] },
      },
      {
        id: "1-2",
        title: "Полный круг",
        intro: "Теперь собери всю цепь без помощи. Помни: току нужен полный круг!",
        hint: "Нужно два провода: от минуса батарейки к лампе и от лампы обратно к плюсу.",
        parts: [battery(5, 5), lamp("eye", "глаз", 5, 1.3)],
        tests: [{ want: { eye: "ok" } }],
        solution: { wires: [["eye.a", "bat.a"], ["eye.b", "bat.b"]] },
      },
      {
        id: "1-3",
        title: "Выключатель",
        intro: "Болтик хочет закрывать глаза, когда спит. Поставь выключатель в круг: включён — горит, выключен — не горит.",
        hint: "Ток идёт через всё по очереди: батарейка, выключатель, лампа и снова батарейка. Нужно три провода.",
        parts: [battery(5, 5), lamp("eye", "глаз", 5, 1.3), { id: "sw", kind: "switch", name: "выключатель", x: 8.6, y: 3.1, vertical: true }],
        tests: [{ set: { sw: true }, want: { eye: "ok" } }, { set: { sw: false }, want: { eye: "off" } }],
        solution: { wires: [["eye.a", "bat.a"], ["bat.b", "sw.b"], ["sw.a", "eye.b"]] },
      },
      {
        id: "1-4",
        title: "Подмигни!",
        intro: "У Болтика два глаза, и он хочет подмигивать! Левый выключатель — для левого глаза, правый — для правого.",
        hint: "Собери два отдельных круга. В каждом своя батарейка, свой выключатель и свой глаз.",
        parts: [
          battery(2.2, 5, 1, { id: "bat1" }),
          lamp("left", "левый глаз", 2.2, 1.3),
          { id: "sw1", kind: "switch", name: "левый выключатель", x: 4.2, y: 3.1, vertical: true },
          battery(7.8, 5, 1, { id: "bat2" }),
          lamp("right", "правый глаз", 7.8, 1.3),
          { id: "sw2", kind: "switch", name: "правый выключатель", x: 5.8, y: 3.1, vertical: true },
        ],
        tests: [
          { set: { sw1: true, sw2: true }, want: { left: "ok", right: "ok" } },
          { set: { sw1: true, sw2: false }, want: { left: "ok", right: "off" } },
          { set: { sw1: false, sw2: true }, want: { left: "off", right: "ok" } },
          { set: { sw1: false, sw2: false }, want: { left: "off", right: "off" } },
        ],
        solution: { wires: [["left.a", "bat1.a"], ["bat1.b", "sw1.b"], ["sw1.a", "left.b"], ["right.b", "bat2.b"], ["bat2.a", "sw2.b"], ["sw2.a", "right.a"]] },
        boss: true,
      },
    ],
  },
  {
    id: 2,
    name: "Голос",
    emoji: "🔊",
    about: "Почему Болтик молчит? Найди, где застрял ток.",
    done: "Болтик снова пищит!",
    theory: {
      title: "Кто пропускает ток?",
      text: [
        "Ток проходит не через всё. Железо, медь и другие металлы его пропускают — это проводники. Поэтому внутри провода всегда металл.",
        "Дерево, резина и пластмасса ток не пропускают — это изоляторы. Поэтому провод снаружи одет в пластмассу: чтобы ток не убежал, куда не надо.",
        "Если прибор молчит, ищи обрыв: место, где круг разорвался. Инженеры проверяют цепь по кусочкам, шаг за шагом. Программисты так же ищут ошибку в коде.",
      ],
      examples: [{ code: "проводники: ключ, монета, ложка, провод\nизоляторы:  дерево, резина, пластмасса, кирпич" }],
    },
    levels: [
      {
        id: "2-1",
        title: "Мостик для тока",
        intro: "В цепи пищалки дырка! Выбери предмет, который пропустит ток, и положи его в пустое место.",
        hint: "Ток пропускают металлы. Что здесь железное?",
        parts: [battery(5, 5), { id: "beep", kind: "buzzer", name: "пищалка", x: 5, y: 1.3, need: 3 }, { id: "gap", kind: "slot", name: "пустое место", x: 8.4, y: 3.1, vertical: true }],
        wires: fixed(["beep.a", "bat.a"], ["bat.b", "gap.b"], ["gap.a", "beep.b"]),
        tray: ["duck", "wood", "key"],
        tests: [{ want: { beep: "ok" } }],
        solution: { items: { gap: "key" } },
      },
      {
        id: "2-2",
        title: "Найди обрыв",
        intro: "Все провода на месте, а пищалка и лампа молчат. Один провод порвался! Найди его и протяни рядом новый. Он у тебя только один.",
        hint: "Рассмотри каждый провод: у порванного посередине торчат кончики. Он слева вверху.",
        parts: [
          battery(5, 5, 2),
          lamp("eye", "лампа", 1.6, 3.1, { vertical: true }),
          { id: "beep", kind: "buzzer", name: "пищалка", x: 5, y: 1.3, need: 3 },
          { id: "sw", kind: "switch", name: "выключатель", x: 8.4, y: 3.1, vertical: true, closed: true },
        ],
        wires: [...fixed(["bat.a", "eye.b"], ["beep.b", "sw.a"], ["sw.b", "bat.b"]), { a: "eye.a", b: "beep.a", fixed: true, broken: true }],
        maxWires: 1,
        tests: [{ set: { sw: true }, want: { beep: "ok", eye: "ok" } }],
        solution: { wires: [["eye.a", "beep.a"]] },
      },
      {
        id: "2-3",
        title: "Кнопка на носу",
        intro: "Нажал на нос — Болтик пищит, отпустил — молчит. Собери круг и закрой дырку подходящим предметом.",
        hint: "Положи монету в пустое место. Потом соедини по кругу: батарейка, кнопка, пищалка, монета, батарейка.",
        parts: [
          battery(5, 5),
          { id: "beep", kind: "buzzer", name: "пищалка", x: 5, y: 1.3, need: 3 },
          { id: "btn", kind: "button", name: "кнопка", x: 8.4, y: 3.1, vertical: true },
          { id: "gap", kind: "slot", name: "пустое место", x: 1.6, y: 3.1, vertical: true },
        ],
        tray: ["brick", "coin", "duck"],
        tests: [{ set: { btn: true }, want: { beep: "ok" } }, { set: { btn: false }, want: { beep: "off" } }],
        solution: { items: { gap: "coin" }, wires: [["bat.b", "btn.b"], ["btn.a", "beep.b"], ["beep.a", "gap.a"], ["gap.b", "bat.a"]] },
      },
      {
        id: "2-4",
        title: "Свет и звук",
        intro: "Лампа должна гореть всегда, а пищалка — пищать, только когда нажата кнопка. Лампа уже подключена.",
        hint: "Сделай второй круг от той же батарейки: плюс, кнопка, пищалка, минус. К одной точке можно подключить несколько проводов.",
        parts: [
          battery(5, 5),
          lamp("eye", "лампа", 5, 3.2),
          { id: "beep", kind: "buzzer", name: "пищалка", x: 5, y: 1.2, need: 3 },
          { id: "btn", kind: "button", name: "кнопка", x: 8.6, y: 2.9, vertical: true },
        ],
        wires: fixed(["eye.a", "bat.a"], ["eye.b", "bat.b"]),
        tests: [{ set: { btn: true }, want: { beep: "ok", eye: "ok" } }, { set: { btn: false }, want: { beep: "off", eye: "ok" } }],
        solution: { wires: [["bat.b", "btn.b"], ["btn.a", "beep.b"], ["beep.a", "bat.a"]] },
        boss: true,
      },
    ],
  },
  {
    id: 3,
    name: "Колёса",
    emoji: "🛞",
    about: "Подбери напряжение, чтобы мотор поехал и не сгорел.",
    done: "Колёса крутятся!",
    theory: {
      title: "Напряжение: как сильно толкает батарейка",
      text: [
        "Напряжение показывает, с какой силой батарейка толкает ток. Его измеряют в вольтах и пишут букву В. Одна наша батарейка даёт 3 вольта.",
        "Если соединить батарейки друг за другом, плюс одной с минусом другой, их силы сложатся: 3 В и 3 В — это уже 6 В.",
        "У каждой детали написано, сколько вольт ей нужно. Мало — она работает еле-еле. Слишком много — сгорит!",
        "А мотору важно ещё и направление. Поменяешь местами плюс и минус — он закрутится в другую сторону.",
      ],
      examples: [{ code: "1 батарейка  = 3 В\n2 батарейки  = 3 + 3 = 6 В\n3 батарейки  = 3 + 3 + 3 = 9 В" }],
    },
    levels: [
      {
        id: "3-1",
        title: "Одной мало",
        intro: "Мотору нужно 6 вольт, а у него только 3. Он еле шевелится! Добавь батарейки кнопкой +.",
        hint: "Одна батарейка — 3 В. Две — 6 В. Три — уже 9 В, это слишком много.",
        parts: [battery(5, 5, 1, { adjust: true }), { id: "mot", kind: "motor", name: "мотор", x: 5, y: 1.4, need: 6, flip: true }],
        wires: fixed(["mot.b", "bat.a"], ["mot.a", "bat.b"]),
        tests: [{ want: { mot: "ok" } }],
        solution: { cells: { bat: 2 } },
      },
      {
        id: "3-2",
        title: "Вперёд, а не назад",
        intro: "Подключи мотор так, чтобы Болтик ехал вперёд. Смотри на значки: плюс к плюсу, минус к минусу.",
        hint: "Плюс батарейки справа, а плюс мотора слева. Провода перекрестятся — это не страшно, они в пластмассе.",
        parts: [battery(5, 5, 2), { id: "mot", kind: "motor", name: "мотор", x: 5, y: 1.4, need: 6 }],
        tests: [{ want: { mot: "ok" } }],
        solution: { wires: [["mot.a", "bat.b"], ["mot.b", "bat.a"]] },
      },
      {
        id: "3-3",
        title: "Каждому своё",
        intro: "Фаре нужно 3 вольта, а мотору — целых 9. Собери два круга и настрой батарейки. Сначала настрой, потом соединяй!",
        hint: "Слева, для фары, оставь одну батарейку. Справа, для мотора, поставь три.",
        parts: [
          battery(2.4, 5, 2, { id: "bat1", adjust: true, name: "левая батарейка" }),
          lamp("eye", "фара", 2.4, 1.4),
          battery(7.6, 5, 1, { id: "bat2", adjust: true, name: "правая батарейка" }),
          { id: "mot", kind: "motor", name: "мотор", x: 7.6, y: 1.4, need: 9, flip: true },
        ],
        tests: [{ want: { eye: "ok", mot: "ok" } }],
        solution: { cells: { bat1: 1, bat2: 3 }, wires: [["eye.a", "bat1.a"], ["eye.b", "bat1.b"], ["mot.a", "bat2.b"], ["mot.b", "bat2.a"]] },
      },
      {
        id: "3-4",
        title: "Поехали!",
        intro: "Мотору нужно 6 вольт, а батарейки лежат отдельно, по 3 вольта. Соедини их друг за другом и добавь выключатель.",
        hint: "Плюс левой батарейки соедини с минусом правой. Потом: плюс правой, выключатель, плюс мотора. И минус мотора — к минусу левой.",
        parts: [
          battery(3, 5, 1, { id: "bat1" }),
          battery(7, 5, 1, { id: "bat2" }),
          { id: "sw", kind: "switch", name: "выключатель", x: 8.8, y: 3, vertical: true },
          { id: "mot", kind: "motor", name: "мотор", x: 5, y: 1.4, need: 6, flip: true },
        ],
        tests: [{ set: { sw: true }, want: { mot: "ok" } }, { set: { sw: false }, want: { mot: "off" } }],
        solution: { wires: [["bat1.b", "bat2.a"], ["bat2.b", "sw.b"], ["sw.a", "mot.a"], ["mot.b", "bat1.a"]] },
        boss: true,
      },
    ],
  },
  {
    id: 4,
    name: "Нервы",
    emoji: "⚡",
    about: "Нежные огоньки сгорают от сильного тока. Научись его уменьшать.",
    done: "Нервы восстановлены!",
    theory: {
      title: "Сопротивление: кран для тока",
      text: [
        "Светодиод — маленькая лампочка, такие горят в гирляндах и телевизорах. Он пропускает ток только в одну сторону: от плюса к минусу. Наоборот — не загорится.",
        "Светодиод нежный: от сильного тока он сгорает. Поэтому рядом ставят резистор. Он мешает току, как узкий кран мешает воде. Больше сопротивление — меньше ток.",
        "Лампы можно соединить по-разному. Друг за другом — и ток у них один на двоих: обе горят тускло. Рядом, каждую к своей батарейке концами, — и обе горят ярко.",
      ],
      examples: [{ code: "друг за другом:  батарейка ➜ лампа ➜ лампа ➜ батарейка\nрядом:           батарейка ➜ лампа ➜ батарейка\n                 батарейка ➜ лампа ➜ батарейка" }],
    },
    levels: [
      {
        id: "4-1",
        title: "Огонёк с характером",
        intro: "Светодиод работает только в одну сторону. И обязательно ставь в круг резистор, чтобы он не сгорел!",
        hint: "Плюс батарейки — к резистору, резистор — к плюсу светодиода, минус светодиода — к минусу батарейки.",
        parts: [battery(5, 5), { id: "led", kind: "led", name: "светодиод", x: 5, y: 1.3, color: "#22c55e" }, { id: "res", kind: "resistor", name: "резистор", x: 8.6, y: 3.1, vertical: true, ohms: 2 }],
        tests: [{ want: { led: "ok" } }],
        solution: { wires: [["bat.b", "res.b"], ["res.a", "led.a"], ["led.b", "bat.a"]] },
      },
      {
        id: "4-2",
        title: "Покрути кран",
        intro: "Батарейка сильная, 9 вольт! Сначала подбери сопротивление ползунком, а потом включай. Нужен ток в зелёной зоне.",
        hint: "Поставь сопротивление от 5 до 9. Если ток красный — добавь, если жёлтый — убавь.",
        parts: [
          battery(5, 5, 3),
          { id: "led", kind: "led", name: "светодиод", x: 5, y: 1.3, flip: true, color: "#38bdf8" },
          { id: "res", kind: "resistor", name: "резистор", x: 8.6, y: 3.1, vertical: true, ohms: 0, adjust: true },
          { id: "sw", kind: "switch", name: "выключатель", x: 1.4, y: 3.1, vertical: true },
        ],
        wires: fixed(["bat.b", "res.b"], ["res.a", "led.a"], ["led.b", "sw.a"], ["sw.b", "bat.a"]),
        tests: [{ set: { sw: true }, want: { led: "ok" } }, { set: { sw: false }, want: { led: "off" } }],
        solution: { ohms: { res: 6 } },
      },
      {
        id: "4-3",
        title: "Вместе, но не по очереди",
        intro: "Две лампы, одна батарейка. Обе должны гореть ярко! Попробуй сначала соединить их друг за другом и посмотри, что будет.",
        hint: "У каждой лампы должен быть свой круг: один конец к плюсу, другой — к минусу. Всего четыре провода.",
        parts: [battery(5, 5), lamp("l1", "левая лампа", 2.8, 1.6), lamp("l2", "правая лампа", 7.2, 1.6)],
        tests: [{ want: { l1: "ok", l2: "ok" } }],
        solution: { wires: [["l1.a", "bat.a"], ["l1.b", "bat.b"], ["l2.a", "bat.a"], ["l2.b", "bat.b"]] },
      },
      {
        id: "4-4",
        title: "Щит управления",
        intro: "Один выключатель включает сразу и лампу, и светодиод. Батарейка на 6 вольт: светодиоду нужен резистор. Настрой его!",
        hint: "Сопротивление — от 3 до 6. Плюс батарейки — к выключателю. От него два пути: к лампе и к плюсу светодиода. После светодиода — резистор, и оба пути возвращаются к минусу.",
        parts: [
          battery(5, 5, 2),
          lamp("eye", "лампа", 5.8, 2.9, { need: 6 }),
          { id: "led", kind: "led", name: "светодиод", x: 3.4, y: 1.3, flip: true, color: "#f43f5e" },
          { id: "res", kind: "resistor", name: "резистор", x: 1.2, y: 3.2, vertical: true, ohms: 0, adjust: true },
          { id: "sw", kind: "switch", name: "выключатель", x: 8.9, y: 3.2, vertical: true },
        ],
        tests: [{ set: { sw: true }, want: { eye: "ok", led: "ok" } }, { set: { sw: false }, want: { eye: "off", led: "off" } }],
        solution: { ohms: { res: 4 }, wires: [["bat.b", "sw.b"], ["sw.a", "eye.b"], ["eye.a", "bat.a"], ["sw.a", "led.a"], ["led.b", "res.a"], ["res.b", "bat.a"]] },
        boss: true,
      },
    ],
  },
  {
    id: 5,
    name: "Мозг",
    emoji: "🧠",
    about: "Подключи детали к мозгу и напиши для него программу.",
    done: "Мозг слушается программы!",
    theory: {
      title: "Программа управляет током",
      text: [
        "Мозг Болтика — это контроллер, маленький компьютер. У него есть выходы 1 и 2. Программа говорит «включи» — и на выходе появляется ток, как у батарейки. Говорит «выключи» — ток пропадает.",
        "Деталь подключают так: один конец к выходу, а другой к минусу контроллера. Круг нужен и здесь!",
        "Команда «жди» держит всё как есть одну секунду. Без неё компьютер выполнит команды так быстро, что ты ничего не увидишь.",
        "Вход К чувствует кнопку. Если нажать её, программа узнает об этом и решит, что делать. Точно так же устроены настоящие роботы, светофоры и игрушки.",
      ],
      examples: [{ note: "Мигнуть один раз:", code: "включи лампу\nжди\nвыключи лампу\nжди" }, { note: "Слушать кнопку:", code: "повтори 6\n    если кнопка нажата\n        включи лампу\n    иначе\n        выключи лампу\n    жди" }],
    },
    levels: [
      {
        id: "5-1",
        title: "Первая программа",
        intro: "Лампа уже подключена к мозгу. Собери программу: лампа горит 2 секунды, а потом гаснет на секунду.",
        hint: "включи лампу, жди, жди, выключи лампу, жди.",
        parts: [cpu, lamp("eye", "лампа", 5, 1.5)],
        wires: fixed(["cpu.1", "eye.a"], ["eye.b", "cpu.-"]),
        show: { ticks: { eye: [1, 1, 0] }, outs: { 1: "лампу" } },
        solution: { program: [on("1"), wait(), wait(), off("1"), wait()] },
      },
      {
        id: "5-2",
        title: "Маячок",
        intro: "Подключи лампу к выходу 1 и к минусу. Потом заставь её мигнуть три раза. Используй «повтори»!",
        hint: "Один конец лампы — к 1, другой — к минусу. Программа: повтори 3 — внутри включи, жди, выключи, жди.",
        parts: [cpu, lamp("eye", "лампа", 5, 1.5)],
        show: { ticks: { eye: [1, 0, 1, 0, 1, 0] }, outs: { 1: "лампу" }, need: ["repeat"] },
        solution: { wires: [["cpu.1", "eye.a"], ["eye.b", "cpu.-"]], program: [repeat(3, on("1"), wait(), off("1"), wait())] },
      },
      {
        id: "5-3",
        title: "Две мигалки",
        intro: "Красная лампа — на выходе 1, синяя — на выходе 2. Они горят по очереди: красная, синяя, красная, синяя.",
        hint: "Повтори 2 — внутри: включи красную, выключи синюю, жди, выключи красную, включи синюю, жди.",
        parts: [cpu, lamp("red", "красная лампа", 2.8, 1.5, { color: "#f87171" }), lamp("blue", "синяя лампа", 7.2, 1.5, { color: "#60a5fa" })],
        show: { ticks: { red: [1, 0, 1, 0], blue: [0, 1, 0, 1] }, outs: { 1: "красную", 2: "синюю" }, need: ["repeat"] },
        solution: {
          wires: [["cpu.1", "red.b"], ["red.a", "cpu.-"], ["cpu.2", "blue.a"], ["blue.b", "cpu.-"]],
          program: [repeat(2, on("1"), off("2"), wait(), off("1"), on("2"), wait())],
        },
      },
      {
        id: "5-4",
        title: "Болтик слушает кнопку",
        intro: "Пищалка — на выход 1, кнопка — между К и минусом. Программа 6 секунд следит за кнопкой: нажата — пищим, отпущена — молчим.",
        hint: "Повтори 6 — внутри: если кнопка нажата — включи пищалку, иначе — выключи пищалку. После «если» — жди.",
        parts: [cpu, { id: "beep", kind: "buzzer", name: "пищалка", x: 2.8, y: 1.5, need: 3 }, { id: "btn", kind: "button", name: "кнопка", x: 7.4, y: 1.8 }],
        show: { ticks: { beep: [0, 1, 1, 0, 1, 0] }, press: [0, 1, 1, 0, 1, 0], outs: { 1: "пищалку" }, need: ["repeat", "if"] },
        solution: {
          wires: [["cpu.1", "beep.b"], ["beep.a", "cpu.-"], ["cpu.K", "btn.a"], ["btn.b", "cpu.-"]],
          program: [repeat(6, iff([on("1")], [off("1")]), wait())],
        },
        boss: true,
      },
    ],
  },
  {
    id: 6,
    name: "Болтик, проснись!",
    emoji: "🤖",
    about: "Собери всё вместе и оживи друга.",
    done: "Болтик ожил!",
    theory: {
      title: "Всё вместе",
      text: [
        "Ты знаешь всё, что нужно: току нужен полный круг, у светодиода есть плюс и минус, без резистора он сгорит, а программа решает, когда что включать.",
        "Сначала подключи глаза и проверь их простой программой. Потом — мотор, потом — кнопку. По одной детали за раз легче найти ошибку. Так работают инженеры.",
      ],
      examples: [{ code: "глаза:  выход 1 ➜ светодиод ➜ резистор ➜ минус\nмотор:  выход 2 ➜ мотор ➜ минус\nкнопка: К ➜ кнопка ➜ минус" }],
    },
    levels: [
      {
        id: "6-1",
        title: "Оживи Болтика",
        intro: "Глаза (через резистор!) — на выход 1, мотор — на 2, кнопка — на К. Глаза горят все 6 секунд, а мотор едет, только пока нажата кнопка.",
        hint: "Программа: включи глаза. Повтори 6 — внутри: если кнопка нажата — включи мотор, иначе — выключи мотор; после «если» — жди.",
        parts: [
          cpu,
          { id: "led", kind: "led", name: "глаза", x: 3.2, y: 1.2, flip: true, color: "#fde047" },
          { id: "res", kind: "resistor", name: "резистор", x: 1.1, y: 3, vertical: true, ohms: 2 },
          { id: "mot", kind: "motor", name: "мотор", x: 6.4, y: 1.4, need: 3 },
          { id: "btn", kind: "button", name: "кнопка", x: 8.9, y: 3, vertical: true },
        ],
        show: { ticks: { led: [1, 1, 1, 1, 1, 1], mot: [0, 1, 1, 0, 0, 1] }, press: [0, 1, 1, 0, 0, 1], outs: { 1: "глаза", 2: "мотор" }, need: ["repeat", "if"] },
        solution: {
          wires: [["cpu.1", "led.a"], ["led.b", "res.a"], ["res.b", "cpu.-"], ["cpu.2", "mot.a"], ["mot.b", "cpu.-"], ["cpu.K", "btn.a"], ["btn.b", "cpu.-"]],
          program: [on("1"), repeat(6, iff([on("2")], [off("2")]), wait())],
        },
        boss: true,
      },
    ],
  },
];

export const SPARK_LEVELS = CHAPTERS.flatMap((c) => c.levels);

export const startSetup = (l: SparkLevel): Setup => ({
  wires: [...(l.wires ?? [])],
  cells: Object.fromEntries(l.parts.filter((p) => p.kind === "battery").map((p) => [p.id, p.cells ?? 1])),
  ohms: Object.fromEntries(l.parts.filter((p) => p.kind === "resistor").map((p) => [p.id, p.ohms ?? 1])),
  items: Object.fromEntries(l.parts.filter((p) => p.kind === "slot").map((p) => [p.id, null])),
  closed: Object.fromEntries(l.parts.filter((p) => p.kind === "switch" || p.kind === "button").map((p) => [p.id, !!p.closed])),
});

// ── checking ──

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Why a part does not do what it should; null — it does. */
function wrong(p: Part, state: PartState, want: "ok" | "off"): string | null {
  if (state === want) return null;
  const n = cap(p.name);
  if (state === "burnt") return p.kind === "led" ? `${n}: ток слишком сильный, сгорело! Добавь сопротивление.` : `${n}: слишком много вольт, сгорело!`;
  if (want === "off") return `${n}: должно быть выключено, а оно работает.`;
  if (state === "back") return `${n}: крутится назад. Поменяй местами плюс и минус.`;
  if (state === "weak") return p.kind === "led" ? `${n}: ток слишком слабый. Убавь сопротивление.` : `${n}: работает еле-еле, не хватает вольт.`;
  return p.kind === "led" ? `${n}: не горит. Проверь круг — и где у светодиода плюс.` : `${n}: не работает. Ток не проходит по кругу.`;
}

export type Verdict = { ok: boolean; msg: string; /** What to show on the board: the switches of the failed check. */ set?: Record<string, boolean> };

export function checkCircuit(l: SparkLevel, setup: Setup): Verdict {
  const added = setup.wires.filter((w) => !w.fixed).length;
  if (l.maxWires !== undefined && added > l.maxWires) return { ok: false, msg: `Новых проводов слишком много: ${added}. Хватит и ${l.maxWires}!` };
  for (const t of l.tests ?? []) {
    const live = solve(l.parts, { ...setup, closed: { ...setup.closed, ...t.set } }, ITEMS);
    // which switches are on, in words
    const when = Object.entries(t.set ?? {})
      .map(([pid, v]) => {
        const p = l.parts.find((x) => x.id === pid)!;
        return `${p.name} ${p.kind === "button" ? (v ? "нажата" : "отпущена") : v ? "включён" : "выключен"}`;
      })
      .join(", ");
    const tell = (msg: string): Verdict => ({ ok: false, msg: when ? `${cap(when)}. ${msg}` : msg, set: t.set });
    if (live.short) return tell(SHORT_TEXT);
    for (const [pid, want] of Object.entries(t.want)) {
      const why = wrong(l.parts.find((x) => x.id === pid)!, live.parts[pid].state, want);
      if (why) return tell(why);
    }
  }
  return { ok: true, msg: "" };
}

export const SHORT_TEXT = "Короткое замыкание! Плюс соединён с минусом напрямую, и батарейка греется. Убери лишний провод.";

export type Show = Verdict & { /** The outputs of the controller and the states of the parts in every second. */ ticks: { pins: Record<string, boolean>; set: Record<string, boolean>; states: Record<string, PartState> }[] };

/** Runs the block program on the circuit and compares every second with the task. */
export function checkProgram(l: SparkLevel, setup: Setup, program: Block[]): Show {
  const show = l.show!;
  const button = l.parts.find((p) => p.kind === "button");
  const setAt = (t: number): Record<string, boolean> => (button ? { [button.id]: !!show.press?.[t] } : {});
  const used = blocksUsed(program);
  const bad = (msg: string, ticks: Show["ticks"] = []): Show => ({ ok: false, msg, ticks });
  if (!program.length) return bad("Программа пустая. Добавь команды!");
  for (const n of show.need ?? []) if (!used.includes(n)) return bad(`В этом уровне нужен блок «${n === "repeat" ? "повтори" : "если кнопка нажата"}».`);
  if (!used.includes("wait")) return bad("Добавь «жди», иначе всё промелькнёт быстрее, чем ты моргнёшь!");
  const pins = runProgram(program, (t) => feelsButton(l.parts, { ...setup, closed: { ...setup.closed, ...setAt(t) } }, ITEMS));
  const length = Object.values(show.ticks)[0].length;
  const ticks: Show["ticks"] = [];
  for (let t = 0; t < length; t++) {
    if (t >= pins.length) return bad(`Программа закончилась слишком рано: прошло ${pins.length} сек., а нужно ${length}.`, ticks);
    const live = solve(l.parts, { ...setup, closed: { ...setup.closed, ...setAt(t) } }, ITEMS, pins[t]);
    ticks.push({ pins: pins[t], set: setAt(t), states: Object.fromEntries(Object.entries(live.parts).map(([k, v]) => [k, v.state])) });
    if (live.short) return bad(SHORT_TEXT, ticks);
    for (const [pid, row] of Object.entries(show.ticks)) {
      const p = l.parts.find((x) => x.id === pid)!;
      const state = live.parts[pid].state;
      const want = row[t] ? "ok" : "off";
      if (state === want) continue;
      const anyPin = pins[t]["1"] || pins[t]["2"];
      if (want === "ok" && state === "off" && !anyPin) return bad(`Секунда ${t + 1}: ${p.name} — должно работать, а программа ничего не включила.`, ticks);
      return bad(`Секунда ${t + 1}. ${wrong(p, state, want)}`, ticks);
    }
  }
  return { ok: true, msg: "", ticks };
}
