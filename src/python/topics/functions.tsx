import { Code, codeOnly, passes, uses, type PythonTopicData } from "../PythonTopic";
import { runPython, sameOutput } from "../interpreter";

const C = Code;

/** The student's code with a few more calls at the end: a function must work for any values, not only for the ones in the task. */
const extra = (code: string, calls: string, expected: string) => {
  const r = runPython(`${code}\n${calls}`);
  return !r.error && sameOutput(r.printed.split("\n").slice(-expected.split("\n").length - 1).join("\n").trim(), expected);
};
const defCount = (code: string) => (codeOnly(code).match(/(^|\n)\s*def\s/g) ?? []).length;

export const FUNCTIONS: PythonTopicData = {
  id: "python-functions",
  theory: {
    title: "Как устроены функции",
    description: "Функция — это своя команда: кусочек программы с именем. Написал один раз — вызывай сколько угодно. Разберём параметры, return и значения по умолчанию.",
    parts: [
      {
        title: "Своя команда: def",
        text: (
          <>
            <C>def имя():</C> создаёт функцию, а строки с отступом под ней — её тело. Пока функцию не вызовут, она ничего
            не делает. Вызов — это имя и круглые скобки: <C>hello()</C>.
          </>
        ),
        examples: [
          { code: 'def hello():\n    print("Привет!")\n\nhello()\nhello()', out: "Привет!\nПривет!", note: "Написали один раз — вызвали дважды." },
          { code: 'def hello()\n    print("Привет!")', out: "SyntaxError: expected ':'", error: true, note: "В конце строки с def, как и после if, нужно двоеточие." },
        ],
      },
      {
        title: "Параметры: что передаём в функцию",
        text: (
          <>
            В скобках после имени пишут параметры — переменные, в которые попадут значения при вызове:{" "}
            <C>def greet(name):</C>. Значение в скобках при вызове — аргумент: <C>greet("Оля")</C>. Забыл аргумент —
            Python скажет <C>TypeError</C>.
          </>
        ),
        examples: [
          { code: 'def greet(name):\n    print("Привет,", name)\n\ngreet("Оля")\ngreet("Тимур")', out: "Привет, Оля\nПривет, Тимур" },
          { code: "def greet(name):\n    print(name)\n\ngreet()", out: "TypeError: greet() missing 1 required positional argument: 'name'", error: true },
        ],
      },
      {
        title: "Несколько параметров",
        text: (
          <>
            Параметров может быть несколько, через запятую. Аргументы попадают в них по порядку. А если написать имя —{" "}
            <C>rect(height=2, width=10)</C> — порядок уже не важен.
          </>
        ),
        examples: [{ code: "def rect(width, height):\n    print(width * height)\n\nrect(3, 4)\nrect(height=2, width=10)", out: "12\n20" }],
      },
      {
        title: "return: функция отдаёт ответ",
        text: (
          <>
            <C>return значение</C> возвращает результат туда, откуда функцию вызвали: его можно положить в переменную или
            сразу посчитать дальше. Функция без return возвращает <C>None</C> — «ничего».
          </>
        ),
        examples: [
          { code: "def square(x):\n    return x * x\n\nresult = square(5)\nprint(result, square(3) + 1)", out: "25 10" },
          { code: "def double(x):\n    print(x * 2)\n\nprint(double(4))", out: "8\nNone", note: "print только показывает число, а функция ничего не вернула — отсюда None." },
        ],
      },
      {
        title: "return сразу заканчивает функцию",
        text: (
          <>
            Как только выполнился <C>return</C>, функция заканчивается — строки после него не работают. Поэтому внутри if
            можно сразу вернуть ответ.
          </>
        ),
        examples: [
          {
            code: 'def sign(n):\n    if n > 0:\n        return "плюс"\n    if n < 0:\n        return "минус"\n    return "ноль"\n\nprint(sign(5), sign(-2), sign(0))',
            out: "плюс минус ноль",
          },
        ],
      },
      {
        title: "Значение по умолчанию",
        text: (
          <>
            Параметру можно дать значение заранее: <C>def power(x, n=2):</C>. Если при вызове n не передали, возьмётся 2.
            Такие параметры пишут в конце.
          </>
        ),
        examples: [{ code: "def power(x, n=2):\n    return x ** n\n\nprint(power(3), power(2, 10))", out: "9 1024" }],
      },
      {
        title: "Свои переменные у каждой функции",
        text: (
          <>
            Переменные, созданные внутри функции, живут только внутри неё — снаружи их не видно. Поэтому результат
            отдают через <C>return</C>. А передать в функцию можно что угодно, даже список.
          </>
        ),
        examples: [
          { code: "def make_secret():\n    secret = 42\n    return secret\n\nprint(make_secret())\nprint(secret)", out: "NameError: name 'secret' is not defined", error: true, note: "Сначала напечатается 42, а потом ошибка: secret есть только внутри функции." },
          { code: "def average(nums):\n    return sum(nums) / len(nums)\n\nprint(average([4, 5, 3]))", out: "4.0" },
        ],
      },
    ],
  },
  game: {
    title: "Пиксель учит новые команды",
    description: "Пять миссий: робот придумывает свои команды — пищит, здоровается, считает и сравнивает числа.",
    finish: "Теперь Пиксель умеет создавать свои команды! Закрепим на практике.",
    missions: [
      {
        title: "Своя команда",
        body: (
          <p>
            Создай функцию <C>beep()</C>, которая печатает «Бип-буп!», и вызови её три раза.
          </p>
        ),
        goal: "В терминале должно появиться три строки: Бип-буп!",
        start: "",
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "Бип-буп!\nБип-буп!\nБип-буп!")
            ? "Нужно три строки «Бип-буп!»:\n```\ndef beep():\n    print(\"Бип-буп!\")\n\nbeep()\nbeep()\nbeep()\n```"
            : !defCount(code)
              ? "Создай функцию через def."
              : (codeOnly(code).match(/print\(/g) ?? []).length > 1
                ? "print нужен только один раз — внутри функции. А вызывай саму функцию."
                : true,
      },
      {
        title: "Приветствие",
        body: (
          <p>
            Функция <C>greet</C> пока ничего не делает (<C>pass</C> — «пусто»). Пусть она печатает «Привет, …!» с тем
            именем, которое ей передали.
          </p>
        ),
        goal: "В терминале должно появиться: Привет, Оля! и Привет, Пиксель!",
        start: 'def greet(name):\n    pass\n\ngreet("Оля")\ngreet("Пиксель")\n',
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "Привет, Оля!\nПривет, Пиксель!")
            ? "Замени pass на печать с параметром:\n```\nprint(f\"Привет, {name}!\")\n```"
            : /Привет, (Оля|Пиксель)/.test(code)
              ? "Не пиши имена в print — бери их из параметра name."
              : true,
      },
      {
        title: "Квадрат",
        body: (
          <p>
            Функция <C>square(x)</C> должна вернуть x, умноженное само на себя. Используй <C>return</C>.
          </p>
        ),
        goal: "В терминале должно появиться: 16 и 49",
        start: "def square(x):\n    pass\n\nprint(square(4))\nprint(square(7))\n",
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "16\n49")
            ? "Должно быть 16 и 49. Верни результат:\n```\nreturn x * x\n```"
            : !uses(code, "return")
              ? "Нужен return — функция должна отдать ответ, а не напечатать его."
              : !extra(code, "print(square(-3))", "9")
                ? "Проверь функцию на других числах: square(-3) должно быть 9."
                : true,
      },
      {
        title: "Кто больше",
        body: (
          <p>
            Функция <C>bigger(a, b)</C> должна вернуть большее из двух чисел.
          </p>
        ),
        goal: "В терминале должно появиться: 8 и 10",
        start: "def bigger(a, b):\n    pass\n\nprint(bigger(3, 8))\nprint(bigger(10, 2))\n",
        check: (r, _a, code) =>
          !sameOutput(r.printed.trim(), "8\n10")
            ? "Должно быть 8 и 10. Сравни числа:\n```\nif a > b:\n    return a\nreturn b\n```"
            : !uses(code, "return")
              ? "Нужен return."
              : !extra(code, "print(bigger(-1, -5))\nprint(bigger(4, 4))", "-1\n4")
                ? "Проверь на других числах: bigger(-1, -5) должно быть -1."
                : true,
      },
      {
        title: "Чётное?",
        body: (
          <p>
            Функция <C>is_even(n)</C> должна вернуть <C>True</C> для чётного числа и <C>False</C> для нечётного. Число
            спрашивает программа.
          </p>
        ),
        goal: "Запусти и ответь роботу. Например: 4 → True, 7 → False",
        start: 'def is_even(n):\n    pass\n\nnumber = int(input("Число: "))\nprint(is_even(number))\n',
        check: (_r, _a, code) =>
          !uses(code, "return")
            ? "Нужен return. Чётное число делится на 2 без остатка:\n```\nreturn n % 2 == 0\n```"
            : passes(code, [
                  { inputs: ["4"], expected: "True" },
                  { inputs: ["7"], expected: "False" },
                  { inputs: ["0"], expected: "True" },
                ])
              ? true
              : "Для 4 и 0 — True, для 7 — False. Подсказка: n % 2 == 0.",
      },
    ],
  },
  levels: [
    {
      badge: "def",
      prompt: "Создай функцию line(), которая печатает строку из 10 дефисов ----------, и вызови её два раза.",
      start: "",
      tests: [{ inputs: [], expected: "----------\n----------" }],
      rule: (code) => defCount(code) > 0 && (codeOnly(code).match(/print\(/g) ?? []).length === 1,
      ruleHint: "один print — внутри функции, а снаружи два вызова line().",
      explain: "```\ndef line():\n    print(\"-\" * 10)\n\nline()\nline()\n```\nФункцию пишут один раз и вызывают сколько нужно.",
    },
    {
      badge: "параметр",
      prompt: "Напиши функцию hello(name), которая печатает «Привет, …!». Спроси имя и вызови её.",
      start: "",
      tests: [
        { inputs: ["Оля"], expected: "Привет, Оля!" },
        { inputs: ["Тимур"], expected: "Привет, Тимур!" },
      ],
      rule: (code) => /def\s+\w+\s*\(\s*\w+/.test(codeOnly(code)),
      ruleHint: "у функции должен быть параметр: def hello(name):",
      explain: "```\ndef hello(name):\n    print(f\"Привет, {name}!\")\n\nhello(input(\"Имя: \"))\n```\nОтвет input сразу передаём аргументом.",
    },
    {
      badge: "return",
      prompt: "Напиши функцию double(x), которая возвращает x, умноженное на 2. Спроси число и выведи double от него.",
      start: "",
      tests: [
        { inputs: ["5"], expected: "10" },
        { inputs: ["-3"], expected: "-6" },
      ],
      rule: (code) => defCount(code) > 0 && uses(code, "return"),
      ruleHint: "функция должна вернуть ответ через return.",
      explain: "```\ndef double(x):\n    return x * 2\n\nn = int(input(\"Число: \"))\nprint(double(n))\n```\nreturn отдаёт число, а печатает уже основная программа.",
    },
    {
      badge: "два параметра",
      prompt: "Напиши функцию area(width, height), которая возвращает площадь прямоугольника. Спроси ширину и высоту и выведи площадь.",
      start: "",
      tests: [
        { inputs: ["3", "4"], expected: "12" },
        { inputs: ["10", "2"], expected: "20" },
      ],
      rule: (code) => /def\s+\w+\s*\(\s*\w+\s*,\s*\w+/.test(codeOnly(code)) && uses(code, "return"),
      ruleHint: "у функции два параметра, а ответ — через return.",
      explain:
        "```\ndef area(width, height):\n    return width * height\n\nw = int(input(\"Ширина: \"))\nh = int(input(\"Высота: \"))\nprint(area(w, h))\n```\nАргументы попадают в параметры по порядку.",
    },
    {
      badge: "по умолчанию",
      prompt: "Программа падает: greet вызывают и с одним аргументом. Сделай, чтобы без второго аргумента было «Привет».",
      start: 'def greet(name, greeting):\n    return greeting + ", " + name + "!"\n\nprint(greet("Оля"))\nprint(greet("Тимур", "Здравствуй"))',
      tests: [{ inputs: [], expected: "Привет, Оля!\nЗдравствуй, Тимур!" }],
      rule: (code) => /def\s+\w+\s*\([^)]*=/.test(codeOnly(code)),
      ruleHint: "дай параметру значение по умолчанию прямо в строке def.",
      explain:
        "```\ndef greet(name, greeting=\"Привет\"):\n    return greeting + \", \" + name + \"!\"\n\nprint(greet(\"Оля\"))\nprint(greet(\"Тимур\", \"Здравствуй\"))\n```\ngreeting=\"Привет\" берётся, когда второй аргумент не передали.",
    },
    {
      badge: "if внутри",
      prompt: "Напиши функцию grade(score): 90 и больше — «отлично», от 70 — «хорошо», меньше — «попробуй ещё». Спроси баллы и выведи оценку.",
      start: "",
      tests: [
        { inputs: ["95"], expected: "отлично" },
        { inputs: ["70"], expected: "хорошо" },
        { inputs: ["30"], expected: "попробуй ещё" },
      ],
      rule: (code) => defCount(code) > 0 && uses(code, "return"),
      ruleHint: "функция должна вернуть оценку через return.",
      explain:
        "```\ndef grade(score):\n    if score >= 90:\n        return \"отлично\"\n    if score >= 70:\n        return \"хорошо\"\n    return \"попробуй ещё\"\n\nprint(grade(int(input(\"Баллы: \"))))\n```\nreturn сразу заканчивает функцию, поэтому elif не обязателен.",
    },
    {
      badge: "список в функцию",
      prompt: "Напиши функцию average(numbers), которая возвращает среднее значение списка. Спроси числа через пробел и выведи среднее.",
      start: "",
      tests: [
        { inputs: ["4 5 3"], expected: "4.0" },
        { inputs: ["10 20"], expected: "15.0" },
      ],
      rule: (code) => defCount(code) > 0 && uses(code, "return"),
      ruleHint: "посчитай среднее в функции и верни его через return.",
      explain:
        "```\ndef average(numbers):\n    return sum(numbers) / len(numbers)\n\nnums = []\nfor p in input(\"Числа: \").split():\n    nums.append(int(p))\nprint(average(nums))\n```\nСреднее — сумма, делённая на количество.",
    },
    {
      badge: "исправь ошибку",
      prompt: "Программа печатает «5» и «Сумма: None». Исправь функцию, чтобы вышло только «Сумма: 5».",
      start: 'def add(a, b):\n    print(a + b)\n\ntotal = add(2, 3)\nprint("Сумма:", total)',
      tests: [{ inputs: [], expected: "Сумма: 5" }],
      rule: (code) => uses(code, "return"),
      ruleHint: "функция должна вернуть сумму через return, а не печатать её.",
      explain: "```\ndef add(a, b):\n    return a + b\n\ntotal = add(2, 3)\nprint(\"Сумма:\", total)\n```\nБез return функция отдаёт None — вот откуда он брался.",
    },
    {
      badge: "max своими руками",
      prompt: "Напиши функцию biggest(numbers), которая находит самое большое число в списке — без max(), циклом. Спроси числа через пробел и выведи ответ.",
      start: "",
      tests: [
        { inputs: ["3 12 7"], expected: "12" },
        { inputs: ["-5 -2 -9"], expected: "-2" },
      ],
      rule: (code) => defCount(code) > 0 && !uses(code, "max") && !/sorted\(|\.sort\(/.test(code) && uses(code, "for"),
      ruleHint: "без max() и sort — пройди по списку циклом for и запоминай самое большое.",
      explain:
        "```\ndef biggest(numbers):\n    best = numbers[0]\n    for n in numbers:\n        if n > best:\n            best = n\n    return best\n\nnums = []\nfor p in input(\"Числа: \").split():\n    nums.append(int(p))\nprint(biggest(nums))\n```\nНачинаем с первого числа и меняем, если нашлось больше.",
    },
    {
      badge: "функция в функции",
      prompt: "Напиши функцию is_vowel(letter) — True для гласной (а, е, ё, и, о, у, ы, э, ю, я) — и функцию count_vowels(word), которая с её помощью считает гласные. Спроси слово и выведи число гласных.",
      start: "",
      tests: [
        { inputs: ["молоко"], expected: "3" },
        { inputs: ["Пиксель"], expected: "2" },
        { inputs: ["дом"], expected: "1" },
      ],
      rule: (code) => defCount(code) >= 2,
      ruleHint: "нужны две функции: is_vowel и count_vowels.",
      explain:
        "```\ndef is_vowel(letter):\n    return letter.lower() in \"аеёиоуыэюя\"\n\ndef count_vowels(word):\n    count = 0\n    for ch in word:\n        if is_vowel(ch):\n            count += 1\n    return count\n\nprint(count_vowels(input(\"Слово: \")))\n```\nОдна функция может вызывать другую.",
    },
  ],
  cards: [
    { text: "Функция работает сразу, как только её написали через def.", answer: false, explain: "Нет, только когда её вызовут: имя и скобки." },
    { text: "В конце строки с def ставят двоеточие.", answer: true, explain: "Да, как после if и for." },
    { text: "Значение в скобках при вызове называют аргументом.", answer: true, explain: "Да: параметр — в def, аргумент — при вызове." },
    { text: "Функция без return возвращает 0.", answer: false, explain: "Нет, она возвращает None — «ничего»." },
    { text: "Строки после return внутри функции не выполняются.", answer: true, explain: "Да, return сразу заканчивает функцию." },
    { text: "Переменную, созданную внутри функции, видно во всей программе.", answer: false, explain: "Нет, она живёт только внутри функции. Результат отдают через return." },
    { text: "def power(x, n=2): — если n не передать, он будет равен 2.", answer: true, explain: "Да, это значение по умолчанию." },
    { text: "print внутри функции и return — одно и то же.", answer: false, explain: "Нет: print показывает на экране, а return отдаёт значение программе." },
    { text: "Одна функция может вызывать другую.", answer: true, explain: "Да, из маленьких функций собирают большие." },
    { text: "Если функции нужен один аргумент, а вызвать её без него, будет TypeError.", answer: true, explain: "Да: missing 1 required positional argument." },
  ],
};
