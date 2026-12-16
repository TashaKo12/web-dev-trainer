import type { TopicSpec } from "../spec";

export const MODULES: TopicSpec = {
  id: "python-modules",
  theory: {
    title: "Встроенные библиотеки",
    about: "Библиотека — это готовые команды, которые уже кто-то написал. Вместе с Python устанавливается больше двухсот библиотек. Их не нужно скачивать, достаточно подключить.",
    parts: [
      {
        title: "Подключаем: import",
        text: "`import math` подключает библиотеку. Потом её команды пишут через точку: `math.sqrt(16)`. Подключают библиотеки в самом начале программы.",
        ex: ["import math\nprint(math.sqrt(16))\nprint(math.pi)", ["print(math.sqrt(16))", "Забыли import — Python не знает слова math."]],
      },
      {
        title: "Берём только нужное: from … import",
        text: "`from math import sqrt` достаёт одну команду, и имя библиотеки писать уже не надо. Через `as` можно дать короткое имя.",
        ex: ["from math import sqrt, pi\nprint(sqrt(25))\nprint(round(pi, 2))", "import math as m\nprint(m.sqrt(9))"],
      },
      {
        title: "math: точная математика",
        text: "`floor` округляет вниз, `ceil` — вверх, `sqrt` — квадратный корень, `pi` — число пи. Запомни: `sqrt` всегда возвращает дробное число.",
        ex: ["import math\nprint(math.floor(3.9), math.ceil(3.1))\nprint(math.factorial(4))", ["import math\nprint(math.ceil(25 / 10))", "25 детей, в автобусе 10 мест: нужно 3 автобуса."]],
      },
      {
        title: "random: случайность",
        text: "`random.randint(1, 6)` — случайное целое от 1 до 6, оба края входят. `random.choice(список)` выбирает один элемент. `random.shuffle(список)` перемешивает сам список.",
        ex: [["import random\nprint(random.randint(1, 6))", "Каждый запуск даёт новое число."], 'import random\ncolors = ["красный", "синий", "зелёный"]\nprint(random.choice(colors))'],
      },
      {
        title: "datetime: даты",
        text: "`date(2026, 12, 31)` — это дата. У неё есть `year`, `month`, `day`. Если вычесть одну дату из другой, в `.days` будет число дней между ними. `date.today()` — сегодня.",
        ex: ["from datetime import date\nd = date(2026, 12, 31)\nprint(d)\nprint(d.day, d.month, d.year)", "from datetime import date\nstart = date(2026, 9, 1)\nend = date(2027, 5, 31)\nprint((end - start).days)"],
      },
      {
        title: "Дата по-нашему: strftime",
        text: "`strftime` печатает дату в нужном виде: `%d` — день, `%m` — месяц, `%Y` — год. А `weekday()` говорит день недели: 0 — понедельник, 6 — воскресенье.",
        ex: ['from datetime import date\nd = date(2027, 5, 9)\nprint(d.strftime("%d.%m.%Y"))\nprint(d.weekday())'],
      },
      {
        title: "statistics и time",
        text: "`statistics.mean(список)` считает среднее, `median` — число посередине. `time.sleep(2)` останавливает программу на две секунды. Здесь, в тренажёре, ждать не придётся.",
        ex: ["import statistics\nmarks = [5, 4, 3, 5]\nprint(statistics.mean(marks))\nprint(statistics.median(marks))", 'import time\nprint("3…")\ntime.sleep(1)\nprint("Пуск!")'],
      },
      {
        title: "Если имя написано неверно",
        text: "Нет такой библиотеки — `ModuleNotFoundError`. Нет такой команды в библиотеке — `AttributeError`. И не называй свой файл `random.py`: Python подключит его вместо настоящей библиотеки.",
        ex: ["import maths", "import math\nprint(math.root(9))"],
      },
    ],
  },
  game: {
    title: "Пиксель готовит полёт",
    about: "Пять миссий: рассчитать топливо, выбрать планету и посчитать дни до старта. Всё — готовыми командами.",
    finish: "К полёту готовы! Закрепим на практике.",
    missions: [
      { title: "Корень", body: "Чтобы открыть люк, нужен квадратный корень из 144. Посчитай его через `math`.", sol: "import math\nprint(math.sqrt(144))", need: [/\bsqrt\(/], rule: "используй sqrt из math.", hint: "Сначала import math, потом print(math.sqrt(144))." },
      { title: "Сколько баков", body: "Спроси, сколько литров топлива нужно. В одном баке 50 литров. Выведи, сколько баков взять: неполный бак тоже берём.", start: 'import math\nliters = int(input("Литров: "))\n', sol: 'import math\nliters = int(input("Литров: "))\nprint(math.ceil(liters / 50))', tests: [["120"], ["100"], ["1"]], hint: "Раздели на 50 и округли вверх: math.ceil(liters / 50)." },
      { title: "Куда летим", body: "Пусть робот сам выберет планету из списка. Выведи одну случайную.", start: 'planets = ["Марс", "Венера", "Юпитер"]\n', sol: 'import random\nplanets = ["Марс", "Венера", "Юпитер"]\nprint(random.choice(planets))', like: [/^(Марс|Венера|Юпитер)$/, "одна из планет: Марс, Венера или Юпитер"], need: [/\b(choice|randint|shuffle|sample)\(/], rule: "выбери планету с помощью random.", hint: "Подключи import random и выведи random.choice(planets)." },
      { title: "Дни до старта", body: "Сегодня 16 декабря 2026 года, старт 12 апреля 2027 года. Выведи, сколько дней осталось.", start: "from datetime import date\n", sol: "from datetime import date\nprint((date(2027, 4, 12) - date(2026, 12, 16)).days)", need: [/\bdate\(/], rule: "посчитай через date.", hint: "Вычти даты и возьми .days: (date(2027, 4, 12) - date(2026, 12, 16)).days." },
      { title: "Код доступа", body: "Придумай случайный код из четырёх цифр: выведи число от 1000 до 9999.", sol: "import random\nprint(random.randint(1000, 9999))", like: [/^[1-9]\d{3}$/, "случайное число от 1000 до 9999"], need: [/\brandint\(/], rule: "используй randint.", hint: "random.randint(1000, 9999) — оба края входят." },
    ],
  },
  levels: [
    { badge: "import", prompt: "Исправь программу: она не знает слова math.", start: "print(math.floor(7.8))", sol: "import math\nprint(math.floor(7.8))", need: [/\bimport\b/], rule: "подключи библиотеку.", note: "import пишут в первой строке." },
    { badge: "from … import", prompt: "Спроси число и выведи его квадратный корень. Команду `sqrt` достань через `from`.", sol: 'from math import sqrt\nn = int(input("Число: "))\nprint(sqrt(n))', tests: [["49"], ["100"], ["2"]], need: [/\bfrom\s+math\s+import\b/], rule: "напиши from math import sqrt.", note: "После from имя math перед командой не нужно." },
    { badge: "ceil()", prompt: "Спроси число учеников. За партой сидят двое. Выведи, сколько нужно парт.", sol: 'import math\nn = int(input("Учеников: "))\nprint(math.ceil(n / 2))', tests: [["25"], ["30"], ["1"]], need: [/\bimport\b/], rule: "используй math.", note: "ceil округляет вверх: 12.5 парты — это 13." },
    { badge: "pi", prompt: "Спроси радиус и выведи площадь круга: пи умножить на радиус в квадрате. Округли до двух знаков.", sol: 'import math\nr = int(input("Радиус: "))\nprint(round(math.pi * r ** 2, 2))', tests: [["1"], ["3"], ["10"]], need: [/\bpi\b/], rule: "возьми pi из math.", note: "round(число, 2) оставляет два знака после точки." },
    { badge: "randint()", prompt: "Брось кубик: выведи случайное число от 1 до 6.", sol: "import random\nprint(random.randint(1, 6))", like: [/^[1-6]$/, "случайное число от 1 до 6"], need: [/\b(randint|choice|random)\(/], rule: "число должно быть случайным.", note: "У randint оба края входят, в отличие от range." },
    { badge: "shuffle()", prompt: "Перемешай список, а потом выведи, сколько в нём элементов и есть ли в нём число 3.", start: "cards = [1, 2, 3, 4, 5]\n", sol: "import random\ncards = [1, 2, 3, 4, 5]\nrandom.shuffle(cards)\nprint(len(cards), 3 in cards)", need: [/\bshuffle\(/], rule: "используй shuffle.", note: "shuffle меняет сам список и возвращает None, как sort." },
    { badge: "date()", prompt: "Спроси день, месяц и год. Выведи дату в виде 05.09.2026.", start: "from datetime import date\n", sol: 'from datetime import date\nd = int(input("День: "))\nm = int(input("Месяц: "))\ny = int(input("Год: "))\nprint(date(y, m, d).strftime("%d.%m.%Y"))', tests: [["5", "9", "2026"], ["31", "12", "2027"]], need: [/\bstrftime\(/], rule: "напечатай дату через strftime.", note: "В date порядок такой: год, месяц, день." },
    { badge: "weekday()", prompt: "Спроси число января 2027 года. Выведи «выходной», если это суббота или воскресенье, иначе «учимся».", start: "from datetime import date\n", sol: 'from datetime import date\nday = int(input("Число января: "))\nif date(2027, 1, day).weekday() >= 5:\n    print("выходной")\nelse:\n    print("учимся")', tests: [["16"], ["18"], ["31"]], need: [/\bweekday\(/], rule: "узнай день недели через weekday.", note: "weekday: 5 — суббота, 6 — воскресенье." },
    { badge: "mean()", prompt: "Спроси оценки через пробел и выведи среднюю, округлив до одного знака.", sol: 'import statistics\nmarks = []\nfor p in input("Оценки: ").split():\n    marks.append(int(p))\nprint(round(statistics.mean(marks), 1))', tests: [["5 4 4"], ["3 4"], ["5 3 4 5 5"]], need: [/\bmean\(/], rule: "используй statistics.mean.", note: "Сначала превращаем оценки в числа, потом считаем среднее." },
    { badge: "исправь ошибку", prompt: "Программа должна выбрать случайное имя, но падает. Исправь её.", start: 'import random\nnames = ["Оля", "Тимур"]\nprint(random.chose(names))', sol: 'import random\nnames = ["Оля", "Тимур"]\nprint(random.choice(names))', like: [/^(Оля|Тимур)$/, "одно из имён: Оля или Тимур"], need: [/\bchoice\(/], rule: "используй choice.", note: "AttributeError значит, что такой команды в библиотеке нет. Правильно — choice." },
  ],
  cards: [
    ["Библиотеку math нужно скачивать из интернета.", false, "Нет, она устанавливается вместе с Python."],
    ["import пишут в начале программы.", true, "Да, чтобы команды были готовы до первого использования."],
    ["random.randint(1, 6) может вернуть 6.", true, "Да, оба края входят."],
    ["math.floor(3.9) равно 4.", false, "Нет, 3: floor округляет вниз. Вверх — ceil."],
    ["После from math import sqrt можно писать просто sqrt(9).", true, "Да, без math и точки."],
    ["random.shuffle(a) возвращает новый список.", false, "Нет, он перемешивает сам список."],
    ["import math as m даёт библиотеке короткое имя m.", true, "Да, потом пишут m.sqrt(9)."],
    ["Разность двух дат можно превратить в число дней.", true, "Да, через .days."],
    ["weekday() для понедельника вернёт 1.", false, "Нет, 0: дни считают с нуля."],
    ["Свой файл лучше не называть random.py.", true, "Да, иначе Python подключит его вместо библиотеки."],
  ],
};
