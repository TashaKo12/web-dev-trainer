import type { BlockTopic, Moment } from "../components/TopicIntro";
import { ifWall, parseMap, prog, rep, run, until, updateList, type Dir, type Frame, type Node, type Program } from "./engine";

// «Тайна станции»: the block «Если» explained right before the levels where it appears in a new way.
// The shows turn to the other side than the level does, so they do not give the answer away.

type Demo = { maps: string[][]; dir: Dir; program: Program };
/** `demo` — the first page; `task` — the second one: the empty «Если» is filled and the program runs. */
export type IfTopic = BlockTopic & { before: string; demo: Demo; task: Demo };

export const IF_TOPICS: IfTopic[] = [
  {
    before: "4-1",
    title: "🔀 Блок «Если впереди стена»",
    text: [
      "Раньше Пиксель делал всё подряд и ни о чём не спрашивал. Блок «Если» — это вопрос. Пиксель смотрит на клетку перед собой: там стена?",
      "Карты бывают разные, а программа одна. Вопрос помогает ей справиться с каждой.",
    ],
    parts: [
      { name: "то (стена)", about: "сюда кладут команды на случай, если впереди стена." },
      { name: "иначе (свободно)", about: "сюда кладут команды на случай, если стены нет. Можно оставить пустым: тогда Пиксель просто пойдёт дальше." },
      { name: "Как положить команду", about: "нажми на нужную часть, она засветится. Потом нажми на команду." },
    ],
    plan: ["Рассмотри все варианты карты: где впереди стена, а где свободно?", "Реши, что делать у стены, и положи это в «то».", "Команды, которые нужны на любой карте, ставь под блоком."],
    quiz: [
      { ask: "Когда Пиксель выполнит команды из части «то»?", options: ["Когда впереди стена", "Всегда", "Когда впереди свободно"], why: "Часть «то» — на случай, если впереди стена." },
      { ask: "Часть «иначе» пустая, впереди свободно. Что сделает Пиксель?", options: ["Пойдёт к следующему блоку", "Сломается", "Повернёт налево"], why: "Пустая часть ничего не делает. Пиксель просто идёт дальше по программе." },
      { ask: "Программа: «Если стена → налево», а под блоком «вперёд». Впереди стена. Что будет?", options: ["Повернёт налево и шагнёт", "Только повернёт", "Врежется в стену"], why: "Сначала сработает «то», а потом команда под блоком. Она выполняется всегда." },
    ],
    task: { maps: [["F#", "S#"], ["##", "SF"]], dir: 1, program: prog([ifWall(["L"]), "F"]) },
    demo: { maps: [["#F#", "S.#"], ["###", "S.F"]], dir: 1, program: prog(["F", ifWall(["L"]), "F"]) },
  },
  {
    before: "4-2",
    title: "🔁 «Если» внутри «Повтори»",
    text: [
      "Один блок «Если» спрашивает один раз. А в длинном коридоре спрашивать нужно всё время: перед каждым шагом.",
      "Положи «Если» внутрь «Повтори» — и Пиксель задаст вопрос на каждом круге.",
    ],
    parts: [
      { name: "стена", about: "Пиксель поворачивает. На этом круге он не шагает." },
      { name: "свободно", about: "Пиксель делает один шаг." },
      { name: "Сколько кругов?", about: "столько, сколько всего шагов и поворотов. Нажимай + и −." },
    ],
    plan: ["Найди правило: что делать у стены, а что — когда свободно.", "Заполни обе части: «то» и «иначе».", "Посчитай шаги и повороты на самой длинной карте. Столько нужно кругов."],
    quiz: [
      { ask: "Зачем класть «Если» внутрь «Повтори»?", options: ["Чтобы спрашивать на каждом круге", "Чтобы Пиксель шёл быстрее", "Чтобы убрать стены"], why: "Каждый круг — новый вопрос о том, что впереди." },
      { ask: "До выхода 3 шага и 1 поворот. На каждом круге — или шаг, или поворот. Сколько кругов?", options: ["4", "3", "1"], why: "Поворот тоже занимает круг: 3 + 1 = 4." },
      { ask: "В «то» — направо, в «иначе» — вперёд. Впереди стена. Что Пиксель сделает на этом круге?", options: ["Только повернёт", "Повернёт и шагнёт", "Только шагнёт"], why: "За один круг выполняется одна часть. Шагнёт он уже на следующем круге." },
    ],
    task: { maps: [["..S", ".##", "F##"], ["F.S", "###", "###"]], dir: 3, program: prog([rep(5, ifWall(["L"], ["F"]))]) },
    demo: { maps: [["##F", "##.", "S.."], ["#F#", "#.#", "S.#"]], dir: 1, program: prog([rep(5, ifWall(["L"], ["F"]))]) },
  },
  {
    before: "5-2",
    title: "🔦 «Если» внутри «Пока не выход»",
    text: [
      "В темноте не видно, сколько шагов до выхода и где поворот. Посчитать круги заранее не получится.",
      "Зато «Пока не выход» сам повторяет столько раз, сколько нужно, а «Если» внутри него смотрит, не пора ли повернуть.",
    ],
    parts: [
      { name: "Пока не выход", about: "повторяет всё, что внутри, пока Пиксель не встанет на дверь." },
      { name: "Если впереди стена", about: "на каждом круге решает: повернуть или шагнуть." },
    ],
    plan: ["Считать круги не нужно: «Пока не выход» остановится сам.", "Реши, в какую сторону поворачивает туннель.", "Положи поворот в «то», а шаг — в «иначе»."],
    quiz: [
      { ask: "Когда остановится «Пока не выход»?", options: ["Когда Пиксель встанет на дверь", "Через 10 кругов", "У первой стены"], why: "Он повторяет, пока Пиксель не дойдёт до выхода." },
      { ask: "Почему здесь не подойдёт «Повтори 5 раз»?", options: ["Неизвестно, сколько кругов нужно", "«Повтори» не умеет поворачивать", "В темноте «Повтори» не работает"], why: "Туннели разной длины, и конца не видно." },
      { ask: "Впереди свободно. Какую часть возьмёт Пиксель?", options: ["«Иначе»", "«То»", "Обе сразу"], why: "Стены нет — значит, «иначе»." },
    ],
    task: { maps: [["..S", ".##", "F##"], ["...S", ".###", "...F"]], dir: 3, program: prog([until(ifWall(["L"], ["F"]))]) },
    demo: { maps: [["##F", "##.", "S.."], ["F..", "##.", "S.."]], dir: 1, program: prog([until(ifWall(["L"], ["F"]))]) },
  },
];

export const ifTopicKey = (t: IfTopic) => `quest-topic:${t.before}`;

const CMD_SAY: Record<string, string> = { F: "Шаг вперёд.", L: "Поворот налево.", R: "Поворот направо." };

function nodeAt(p: Program, path: string) {
  let list = p.main;
  let node = list[0];
  for (const part of path.split("/").slice(1)) {
    const [i, slot] = part.split(".");
    node = list[Number(i)];
    if (slot) list = (node as unknown as Record<string, typeof list>)[slot];
  }
  return node;
}

export type IfMoment = Moment & { map: number; frame: Frame | null; program: Program; into: string; press?: string };

/** Every moment of the show: the maps one after another with the same program. */
export function ifShow(demo: Demo): (IfMoment & { frame: Frame })[] {
  const { program } = demo;
  return demo.maps.flatMap((rows, map) =>
    run(parseMap(rows), demo.dir, program).frames.map((frame, i) => {
      let say = `Вариант ${map + 1}. ${map ? "Карта другая, а программа та же." : "Смотри, как работает программа."}`;
      let ms = 2000;
      const node = i ? nodeAt(program, frame.path) : null;
      if (frame.event === "win") [say, ms] = ["Пиксель у двери. Получилось!", 1900];
      else if (node?.k === "if") {
        ms = 2300;
        say = frame.answer
          ? "Впереди стена? Да! Пиксель берёт команды из части «то»."
          : `Впереди стена? Нет, свободно. ${node.else.length ? "Пиксель берёт команды из части «иначе»." : "Часть «иначе» пустая — Пиксель идёт дальше по программе."}`;
      } else if (node?.k === "cmd") [say, ms] = [CMD_SAY[node.c], 950];
      return { map, frame, program, into: "", say, ms };
    }),
  );
}

const CMD_NAME: Record<string, string> = { F: "Вперёд", L: "Налево", R: "Направо" };

/** The second page: the block «Если» stands empty like in a level, the parts are filled one by one, then the program runs. */
export function taskShow(task: Demo): IfMoment[] {
  const first = task.program.main[0];
  const boxed = first.k === "loop" || first.k === "while";
  const at = boxed ? "main/0.body/0" : "main/0";
  const full = nodeAt(task.program, at) as Extract<Node, { k: "if" }>;
  const empty: Node = { ...full, then: [], else: [] };
  let program: Program = { main: [first.k === "loop" ? { ...first, n: 3, body: [empty] } : first.k === "while" ? { ...first, body: [empty] } : empty], fn: [] };
  const out: IfMoment[] = [];
  const show = (say: string, into: string, press?: string, ms = 2600) => out.push({ map: 0, frame: null, program, into, press, say, ms });
  const fill = (into: string, list: Node[]) => {
    for (const n of list) {
      if (n.k !== "cmd") continue;
      program = updateList(program, into, (l) => [...l, n]);
      show(`Нажми «${CMD_NAME[n.c]}» — команда попала внутрь.`, into, n.c);
    }
  };
  show("Так начинается задание: блок «Если» уже стоит, но он пустой.", "", undefined, 3000);
  show("Что делать у стены? Нажми на часть «то» — она засветится.", `${at}.then`);
  fill(`${at}.then`, full.then);
  if (full.else.length) {
    show("А если свободно? Нажми на часть «иначе».", `${at}.else`);
    fill(`${at}.else`, full.else);
  }
  if (first.k === "loop") {
    program = updateList(program, "main", (l) => l.map((n) => (n.k === "loop" ? { ...n, n: first.n } : n)));
    show(`Шагов и поворотов вместе — ${first.n}. Нажимай «+», пока не станет ${first.n}.`, "", undefined, 3400);
  }
  const rest = task.program.main.slice(1);
  if (rest.length) {
    show("Эти команды нужны на любой карте. Нажми «Готово» и ставь их под блоком.", "main", undefined, 3200);
    for (const n of rest) {
      if (n.k !== "cmd") continue;
      program = updateList(program, "main", (l) => [...l, n]);
      show(`Нажми «${CMD_NAME[n.c]}».`, "main", n.c);
    }
  }
  show("Программа готова. Нажимай «Запустить»!", "", undefined, 2400);
  return [...out, ...ifShow(task)];
}
