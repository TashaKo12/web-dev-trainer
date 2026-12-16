import { Code, codeOnly, passes, uses, type PythonTopicData } from "../PythonTopic";
import { sameOutput } from "../interpreter";

const C = Code;

export const LISTS: PythonTopicData = {
  id: "python-lists",
  theory: {
    title: "Как устроены списки",
    description: "Список — это много значений в одной переменной: оценки, покупки, имена друзей. Разберём, как достать элемент, добавить новый, убрать лишний и пройти по всем сразу.",
    parts: [
      {
        title: "Список — много значений сразу",
        text: (
          <>
            Список пишут в квадратных скобках, значения разделяют запятыми: <C>[3, 7, 1]</C>. В одном списке могут быть
            числа, строки и что угодно ещё. <C>len(…)</C> говорит, сколько в списке элементов.
          </>
        ),
        examples: [
          { code: 'fruits = ["яблоко", "банан", "киви"]\nprint(fruits)', out: "['яблоко', 'банан', 'киви']", note: "Строки внутри списка Python показывает в одинарных кавычках." },
          { code: "nums = [3, 7, 1]\nprint(nums, len(nums))", out: "[3, 7, 1] 3" },
        ],
      },
      {
        title: "Номер элемента: индекс",
        text: (
          <>
            Как и буквы в строке, элементы списка пронумерованы с нуля: первый — <C>a[0]</C>, последний — <C>a[-1]</C>.
            Номера дальше конца нет — будет <C>IndexError</C>.
          </>
        ),
        examples: [
          { code: 'colors = ["red", "green", "blue"]\nprint(colors[0], colors[-1])', out: "red blue" },
          { code: 'colors = ["red", "green", "blue"]\nprint(colors[3])', out: "IndexError: list index out of range", error: true, note: "Три элемента — номера 0, 1 и 2." },
        ],
      },
      {
        title: "Меняем и добавляем",
        text: (
          <>
            В отличие от строки, список можно менять: <C>a[0] = …</C> кладёт новое значение на место первого.{" "}
            <C>a.append(x)</C> добавляет элемент в конец. Часто начинают с пустого списка <C>[]</C> и добавляют по одному.
          </>
        ),
        examples: [
          { code: 'pets = ["кот", "пёс"]\npets.append("хомяк")\npets[0] = "кошка"\nprint(pets)', out: "['кошка', 'пёс', 'хомяк']" },
          { code: "scores = []\nscores.append(5)\nscores.append(4)\nprint(scores)", out: "[5, 4]" },
        ],
      },
      {
        title: "Убираем: pop и remove",
        text: (
          <>
            <C>a.pop()</C> достаёт последний элемент и отдаёт его, <C>a.pop(0)</C> — первый. <C>a.remove(x)</C> убирает
            значение x — только первое такое, что найдёт.
          </>
        ),
        examples: [
          { code: "queue = [10, 20, 30]\nlast = queue.pop()\nprint(last, queue)", out: "30 [10, 20]" },
          { code: 'animals = ["кот", "пёс", "кот"]\nanimals.remove("кот")\nprint(animals)', out: "['пёс', 'кот']", note: "Второй кот остался: remove убирает только первого." },
        ],
      },
      {
        title: "Перебираем в цикле for",
        text: (
          <>
            <C>for x in a:</C> по очереди кладёт в x каждый элемент списка. Так удобно напечатать всё или посчитать
            сумму.
          </>
        ),
        examples: [
          { code: 'for fruit in ["яблоко", "груша"]:\n    print("Я люблю", fruit)', out: "Я люблю яблоко\nЯ люблю груша" },
          { code: "nums = [4, 8, 15]\ntotal = 0\nfor n in nums:\n    total += n\nprint(total)", out: "27" },
        ],
      },
      {
        title: "Готовые помощники",
        text: (
          <>
            <C>sum(a)</C> — сумма, <C>min(a)</C> и <C>max(a)</C> — самый маленький и самый большой, <C>sorted(a)</C> —
            новый список по порядку, а <C>a.sort()</C> упорядочивает сам список. <C>x in a</C> проверяет, есть ли x в
            списке.
          </>
        ),
        examples: [
          { code: "nums = [5, 2, 9]\nprint(sum(nums), min(nums), max(nums))", out: "16 2 9" },
          { code: "nums = [5, 2, 9]\nprint(sorted(nums), 2 in nums, 7 in nums)", out: "[2, 5, 9] True False" },
        ],
      },
      {
        title: "Из строки — список и обратно",
        text: (
          <>
            <C>s.split()</C> режет строку по пробелам и даёт список слов — удобно, когда в <C>input()</C> вводят
            несколько значений. <C>"-".join(a)</C> склеивает список строк обратно, вставляя между ними «-».
          </>
        ),
        examples: [
          { code: 'words = "мама мыла раму".split()\nprint(words, len(words))', out: "['мама', 'мыла', 'раму'] 3" },
          { code: 'print("-".join(["a", "b", "c"]))', out: "a-b-c", note: "Числа после split — это ещё текст: чтобы считать, оберни каждое в int(…)." },
        ],
      },
    ],
  },
  game: {
    title: "Пиксель собирает рюкзак",
    description: "Пять миссий: робот собирается в поход — складывает вещи, считает монеты и пишет список покупок.",
    finish: "Рюкзак собран! Пиксель теперь умеет хранить много всего в одном списке. Закрепим на практике.",
    missions: [
      {
        title: "Рюкзак",
        body: (
          <p>
            Создай список <C>backpack</C> из трёх вещей: «фонарик», «карта», «компас» — и выведи его целиком.
          </p>
        ),
        goal: "В терминале должно появиться: ['фонарик', 'карта', 'компас']",
        start: "",
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "['фонарик', 'карта', 'компас']")
            ? "Должно получиться ['фонарик', 'карта', 'компас']. Список пишут так:\n```\nbackpack = [\"фонарик\", \"карта\", \"компас\"]\nprint(backpack)\n```"
            : !/\[/.test(codeOnly(code))
              ? "Создай настоящий список в квадратных скобках, а не просто текст."
              : true,
      },
      {
        title: "Ещё одна вещь",
        body: (
          <p>
            Пиксель проголодался. Добавь в конец рюкзака «бутерброд» методом <C>append</C> и выведи рюкзак.
          </p>
        ),
        goal: "В терминале должно появиться: ['фонарик', 'карта', 'бутерброд']",
        start: 'backpack = ["фонарик", "карта"]\n',
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "['фонарик', 'карта', 'бутерброд']")
            ? "Должно получиться ['фонарик', 'карта', 'бутерброд']."
            : !/\.append\(/.test(code)
              ? "Добавь вещь методом append:\n```\nbackpack.append(\"бутерброд\")\n```"
              : true,
      },
      {
        title: "Первая и последняя",
        body: (
          <p>
            В списке планеты по порядку от Солнца. Выведи через пробел первую и последнюю — по индексам.
          </p>
        ),
        goal: "В терминале должно появиться: Меркурий Марс",
        start: 'planets = ["Меркурий", "Венера", "Земля", "Марс"]\n',
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "Меркурий Марс")
            ? "Нужно: Меркурий Марс. Первый элемент — planets[0], последний — planets[-1]."
            : !/\w\s*\[\s*-?\d+\s*\]/.test(codeOnly(code))
              ? "Возьми планеты по номерам в квадратных скобках."
              : true,
      },
      {
        title: "Копилка",
        body: (
          <p>
            Пиксель нашёл монеты. Посчитай, сколько всего денег в списке <C>coins</C>, и выведи число. Не считай в уме —
            пусть посчитает программа.
          </p>
        ),
        goal: "В терминале должно появиться: 25",
        start: "coins = [5, 10, 2, 8]\n",
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "25")
            ? "Должно получиться 25. Помогут sum(coins) или цикл for с переменной total."
            : /print\(\s*25\s*\)/.test(codeOnly(code))
              ? "Не пиши готовый ответ — посчитай: print(sum(coins))."
              : true,
      },
      {
        title: "Список покупок",
        body: (
          <p>
            Спроси через <C>input</C> покупки одной строкой через пробел и выведи, сколько вещей нужно купить.
          </p>
        ),
        goal: "Запусти и ответь роботу. Например: хлеб молоко сыр → 3",
        start: 'items = input("Что купить? ")\n',
        check: (_r, _a, code) =>
          passes(code, [
            { inputs: ["хлеб молоко сыр"], expected: "3" },
            { inputs: ["яблоки"], expected: "1" },
          ])
            ? true
            : "Разрежь строку на слова и посчитай их:\n```\nprint(len(items.split()))\n```",
      },
    ],
  },
  levels: [
    {
      badge: "split() и len()",
      prompt: "Спроси несколько слов через пробел и выведи, сколько их.",
      start: "",
      tests: [
        { inputs: ["кот пёс ёж"], expected: "3" },
        { inputs: ["привет"], expected: "1" },
      ],
      rule: (code) => /\.split\(/.test(code),
      ruleHint: "разрежь строку методом split().",
      explain: "```\nwords = input(\"Слова: \").split()\nprint(len(words))\n```\nsplit() даёт список слов, len считает их.",
    },
    {
      badge: "индекс",
      prompt: "В списке дни недели. Спроси номер дня от 1 до 7 и выведи его название.",
      start: 'days = ["пн", "вт", "ср", "чт", "пт", "сб", "вс"]\n',
      tests: [
        { inputs: ["1"], expected: "пн" },
        { inputs: ["7"], expected: "вс" },
        { inputs: ["3"], expected: "ср" },
      ],
      rule: (code) => /\w\s*\[[^\]]*\]/.test(codeOnly(code).replace(/^.*=\s*\[[^\]]*\]/m, "")),
      ruleHint: "достань день по номеру в квадратных скобках.",
      explain:
        "```\ndays = [\"пн\", \"вт\", \"ср\", \"чт\", \"пт\", \"сб\", \"вс\"]\nn = int(input(\"Номер дня: \"))\nprint(days[n - 1])\n```\nЛюди считают с 1, а Python — с 0, поэтому n - 1.",
    },
    {
      badge: "append()",
      prompt: "Спроси три числа по одному, сложи их в список и выведи список.",
      start: "",
      tests: [
        { inputs: ["5", "2", "9"], expected: "[5, 2, 9]" },
        { inputs: ["1", "1", "0"], expected: "[1, 1, 0]" },
      ],
      rule: (code) => /\.append\(/.test(code),
      ruleHint: "добавляй числа в список методом append().",
      explain:
        "```\nnumbers = []\nfor i in range(3):\n    numbers.append(int(input(\"Число: \")))\nprint(numbers)\n```\nНачинаем с пустого списка и добавляем по одному. int — чтобы в списке были числа, а не текст.",
    },
    {
      badge: "сумма",
      prompt: "Спроси числа одной строкой через пробел и выведи их сумму.",
      start: "",
      tests: [
        { inputs: ["1 2 3"], expected: "6" },
        { inputs: ["10 5"], expected: "15" },
        { inputs: ["7"], expected: "7" },
      ],
      rule: (code) => /\.split\(/.test(code),
      ruleHint: "разрежь строку через split() и сложи числа.",
      explain:
        "```\nparts = input(\"Числа: \").split()\ntotal = 0\nfor p in parts:\n    total += int(p)\nprint(total)\n```\nПосле split каждое число — ещё текст, поэтому int(p).",
    },
    {
      badge: "max()",
      prompt: "Спроси числа одной строкой через пробел и выведи самое большое.",
      start: "",
      tests: [
        { inputs: ["3 12 7"], expected: "12" },
        { inputs: ["-5 -2 -9"], expected: "-2" },
      ],
      explain:
        "```\nnumbers = []\nfor p in input(\"Числа: \").split():\n    numbers.append(int(p))\nprint(max(numbers))\n```\nЕсли не превратить в числа, max сравнит текст, и «7» окажется больше «12».",
    },
    {
      badge: "for по списку",
      prompt: "Поприветствуй каждого друга из списка: Привет, Оля! — и так для каждого, на отдельной строке.",
      start: 'friends = ["Оля", "Тимур", "Пиксель"]\n',
      tests: [{ inputs: [], expected: "Привет, Оля!\nПривет, Тимур!\nПривет, Пиксель!" }],
      rule: (code) => uses(code, "for"),
      ruleHint: "пройди по списку циклом for.",
      explain: "```\nfriends = [\"Оля\", \"Тимур\", \"Пиксель\"]\nfor name in friends:\n    print(f\"Привет, {name}!\")\n```\nЦикл сам берёт по очереди каждое имя.",
    },
    {
      badge: "in",
      prompt: "Это список гостей. Спроси имя и выведи «Проходи!», если оно в списке, иначе «Тебя нет в списке».",
      start: 'guests = ["Аня", "Боря", "Вика"]\n',
      tests: [
        { inputs: ["Боря"], expected: "Проходи!" },
        { inputs: ["Гоша"], expected: "Тебя нет в списке" },
      ],
      rule: (code) => uses(code, "in"),
      ruleHint: "проверь через in.",
      explain:
        "```\nguests = [\"Аня\", \"Боря\", \"Вика\"]\nname = input(\"Имя: \")\nif name in guests:\n    print(\"Проходи!\")\nelse:\n    print(\"Тебя нет в списке\")\n```\nin сам просматривает весь список.",
    },
    {
      badge: "sorted() и join()",
      prompt: "Спроси слова через пробел и выведи их по алфавиту — тоже через пробел, одной строкой.",
      start: "",
      tests: [
        { inputs: ["груша яблоко арбуз"], expected: "арбуз груша яблоко" },
        { inputs: ["кот ананас"], expected: "ананас кот" },
      ],
      rule: (code) => /sorted\(|\.sort\(/.test(code),
      ruleHint: "упорядочь слова через sorted() или sort().",
      explain: "```\nwords = input(\"Слова: \").split()\nprint(\" \".join(sorted(words)))\n```\njoin склеивает список обратно в строку.",
    },
    {
      badge: "pop()",
      prompt: "В очереди трое. Достань из списка первого (pop), выведи «Обслужен: …», а потом оставшуюся очередь.",
      start: 'queue = ["Аня", "Боря", "Вика"]\n',
      tests: [{ inputs: [], expected: "Обслужен: Аня\n['Боря', 'Вика']" }],
      rule: (code) => /\.pop\(/.test(code),
      ruleHint: "достань первого методом pop(0).",
      explain: "```\nqueue = [\"Аня\", \"Боря\", \"Вика\"]\nfirst = queue.pop(0)\nprint(\"Обслужен:\", first)\nprint(queue)\n```\npop(0) убирает первый элемент и отдаёт его.",
    },
    {
      badge: "исправь ошибку",
      prompt: "Программа должна печатать последнюю оценку, но падает с IndexError. Исправь её — не печатай готовое число.",
      start: "marks = [5, 4, 3]\nprint(marks[3])",
      tests: [{ inputs: [], expected: "3" }],
      rule: (code) => !/print\(\s*3\s*\)/.test(codeOnly(code)) && /\w\s*\[\s*-?\d+\s*\]/.test(codeOnly(code).split("\n").slice(1).join("\n")),
      ruleHint: "возьми оценку из списка по номеру.",
      explain: "```\nmarks = [5, 4, 3]\nprint(marks[-1])\n```\nВ списке три элемента — номера 0, 1, 2. Последний — marks[2] или marks[-1].",
    },
  ],
  cards: [
    { text: "Первый элемент списка a — это a[1].", answer: false, explain: "Нет, a[0]: номера начинаются с нуля, как у строк." },
    { text: "В одном списке могут быть и числа, и строки.", answer: true, explain: "Да, например [1, \"кот\", 2.5]." },
    { text: "a.append(5) добавляет 5 в начало списка.", answer: false, explain: "Нет, в конец. В начало — a.insert(0, 5)." },
    { text: "len([1, 2, 3]) равно 3.", answer: true, explain: "Да, len считает элементы." },
    { text: "Элемент списка можно заменить: a[0] = 10.", answer: true, explain: "Да, список можно менять — в отличие от строки." },
    { text: "\"кот пёс\".split() даёт [\"кот\", \"пёс\"].", answer: true, explain: "Да, split режет строку по пробелам." },
    { text: "a.pop() убирает первый элемент списка.", answer: false, explain: "Нет, последний. Первый — a.pop(0)." },
    { text: "sum([\"1\", \"2\"]) равно 3.", answer: false, explain: "Нет, будет TypeError: в списке текст. Сначала int(…)." },
    { text: "Если написать b = a и сделать b.append(1), изменится и a.", answer: true, explain: "Да: a и b — две таблички на одном и том же списке." },
    { text: "3 in [1, 2, 3] — это True.", answer: true, explain: "Да, in проверяет, есть ли значение в списке." },
  ],
};
