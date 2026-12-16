import type { TopicSpec } from "../spec";

export const PIP_PACKAGES: TopicSpec = {
  id: "python-packages",
  packages: ["emoji", "num2words", "requests"],
  theory: {
    title: "Библиотеки, которые устанавливают",
    about: "Кроме встроенных, есть сотни тысяч библиотек, которые написали другие программисты. Их сначала устанавливают командой pip, а потом подключают как обычно.",
    parts: [
      {
        title: "Откуда берут библиотеки: pip",
        text: "Библиотеки лежат на сайте PyPI. Программа `pip` скачивает их оттуда и устанавливает. Команду `pip install emoji` набирают в командной строке, а не в самой программе! Установить нужно один раз, а `import` писать в каждой программе.",
        ex: [["import maths_helper", "Так выглядит ошибка, когда библиотеки нет: её не установили или ошиблись в имени."]],
      },
      {
        title: "Как это работает в тренажёре",
        text: "В заданиях над программой есть командная строка. Набери в ней `pip install emoji` и нажми Enter: библиотека установится, и `import emoji` заработает. По-настоящему ничего не скачивается, это учебная модель с теми же командами. `pip list` покажет, что уже установлено.",
        ex: ['import emoji\nprint(emoji.emojize("Привет, :robot:!"))'],
      },
      {
        title: "emoji: картинки по имени",
        text: "`emoji.emojize` заменяет имена между двоеточиями на картинки. Здесь есть: `:robot:`, `:rocket:`, `:star:`, `:fire:`, `:cat:`, `:dog:`, `:pizza:`, `:sun:`, `:trophy:`, `:red_heart:`, `:thumbs_up:`.",
        ex: ['import emoji\nprint(emoji.emojize(":star: " * 3))', 'from emoji import emojize\nname = "cat"\nprint(emojize(f"Это :{name}:"))'],
      },
      {
        title: "num2words: числа словами",
        text: "`num2words(число)` пишет число словами. По умолчанию по-английски, а с `lang=\"ru\"` — по-русски. Так печатают суммы в чеках.",
        ex: ['from num2words import num2words\nprint(num2words(42))\nprint(num2words(42, lang="ru"))', 'from num2words import num2words\nfor n in [1, 21, 105]:\n    print(n, num2words(n, lang="ru"))'],
      },
      {
        title: "requests: данные из интернета",
        text: "`requests.get(адрес)` спрашивает сервер. В ответе есть `status_code`: 200 — всё хорошо, 404 — такой страницы нет. `json()` превращает ответ в словарь. Наш сервер учебный: `https://school.example`.",
        ex: ['import requests\nr = requests.get("https://school.example/robot")\nprint(r.status_code)\nprint(r.json())', 'import requests\nr = requests.get("https://school.example/nothing")\nprint(r.status_code)'],
      },
      {
        title: "Ответ — это словарь",
        text: "Дальше с ответом работают как с обычным словарём: берут значения по ключам. Погода здесь есть по адресам `/weather/kazan` и `/weather/sochi`.",
        ex: ['import requests\nr = requests.get("https://school.example/weather/sochi")\ndata = r.json()\nprint(data["city"], data["temp"])'],
      },
      {
        title: "Осторожно с установкой",
        text: "Установить можно что угодно, и не все библиотеки безопасны: бывают подделки с похожими именами. Проверяй название по буквам, бери известные библиотеки и спрашивай взрослых, прежде чем ставить новое на компьютер.",
        ex: [["import numwords", "Одна пропущенная цифра — и это уже другая библиотека."]],
      },
    ],
  },
  game: {
    title: "Пиксель расширяет программу",
    about: "Пять миссий: робот ставит новые библиотеки и учится говорить картинками, словами и спрашивать сервер.",
    finish: "Теперь Пикселю доступны тысячи библиотек! Закрепим на практике.",
    missions: [
      { title: "Первая установка", body: "Набери в командной строке `pip install emoji`. Потом запусти программу: она уже готова, только допиши после двоеточия имя `rocket`.", start: 'import emoji\nprint(emoji.emojize("Старт ::"))\n', sol: 'import emoji\nprint(emoji.emojize("Старт :rocket:"))', need: [/emojize\(/], rule: "напечатай картинку через emojize.", hint: "Имя стоит между двоеточиями: :rocket:." },
      { title: "Настроение", body: "Выведи «Пиксель любит» и сердце `:red_heart:` через пробел.", start: "import emoji\n", sol: 'import emoji\nprint(emoji.emojize("Пиксель любит :red_heart:"))', need: [/emojize\(/], rule: "используй emojize.", hint: 'emoji.emojize("Пиксель любит :red_heart:")' },
      { title: "Число словами", body: "Установи `num2words`. Спроси число и выведи его словами по-русски.", start: "from num2words import num2words\n", sol: 'from num2words import num2words\nn = int(input("Число: "))\nprint(num2words(n, lang="ru"))', tests: [["7"], ["21"], ["340"]], hint: 'num2words(n, lang="ru") — не забудь int, чтобы ответ стал числом.' },
      { title: "Спроси сервер", body: "Установи `requests`. Узнай у сервера про робота по адресу `https://school.example/robot` и выведи его заряд — ключ `battery`.", start: 'import requests\nr = requests.get("https://school.example/robot")\n', sol: 'import requests\nr = requests.get("https://school.example/robot")\nprint(r.json()["battery"])', need: [/\.json\(/], rule: "достань заряд из ответа сервера.", hint: 'Словарь лежит в r.json(), нужный ключ — "battery".' },
      { title: "Есть ли страница", body: "Спроси адрес страницы, например /robot. Выведи «есть», если сервер ответил 200, иначе «нет».", start: 'import requests\npage = input("Страница: ")\nr = requests.get("https://school.example" + page)\n', sol: 'import requests\npage = input("Страница: ")\nr = requests.get("https://school.example" + page)\nif r.status_code == 200:\n    print("есть")\nelse:\n    print("нет")', tests: [["/robot"], ["/cat"], ["/weather/kazan"]], hint: "Сравни r.status_code с числом 200." },
    ],
  },
  levels: [
    { badge: "pip install", prompt: "Установи библиотеку `emoji` и выведи пиццу `:pizza:`.", sol: 'import emoji\nprint(emoji.emojize(":pizza:"))', need: [/emojize\(/], rule: "используй emojize.", note: "Команда pip — в командной строке, import — в программе." },
    { badge: "emojize()", prompt: "Спроси, сколько звёзд поставить, и выведи столько картинок `:star:` подряд, без пробелов.", sol: 'import emoji\nn = int(input("Сколько звёзд? "))\nprint(emoji.emojize(":star:" * n))', tests: [["3"], ["5"], ["1"]], need: [/emojize\(/], rule: "используй emojize.", note: "Сначала повторили текст, потом превратили его в картинки." },
    { badge: "from … import", prompt: "Спроси имя животного по-английски, `cat` или `dog`, и выведи его картинку.", sol: 'from emoji import emojize\nname = input("Кто? ")\nprint(emojize(":" + name + ":"))', tests: [["cat"], ["dog"]], need: [/emojize\(/], rule: "используй emojize.", note: "Имя картинки склеили из кусочков: двоеточие, слово, двоеточие." },
    { badge: "num2words", prompt: "Спроси сумму и выведи чек: «К оплате: сто пять рублей».", sol: 'from num2words import num2words\nn = int(input("Сумма: "))\nprint("К оплате:", num2words(n, lang="ru"), "рублей")', tests: [["105"], ["2000"], ["48"]], need: [/num2words\(/], rule: "используй num2words.", note: "Для русского языка нужен lang=\"ru\"." },
    { badge: "по-английски", prompt: "Выведи числа от 1 до 5 английскими словами, каждое на своей строке.", sol: "from num2words import num2words\nfor n in range(1, 6):\n    print(num2words(n))", need: [/num2words\(/, /\bfor\b|\bwhile\b/], rule: "используй num2words и цикл.", note: "Без lang библиотека отвечает по-английски." },
    { badge: "status_code", prompt: "Спроси страницу сервера и выведи номер ответа: `status_code`. Сервер: `https://school.example`.", sol: 'import requests\npage = input("Страница: ")\nprint(requests.get("https://school.example" + page).status_code)', tests: [["/robot"], ["/secret"]], need: [/\bget\(/], rule: "спроси сервер через requests.get.", note: "200 — страница есть, 404 — нет." },
    { badge: "json()", prompt: "Спроси город по-английски, `kazan` или `sochi`. Выведи температуру с сервера: адрес `/weather/город`, ключ `temp`.", sol: 'import requests\ncity = input("Город: ")\nr = requests.get("https://school.example/weather/" + city)\nprint(r.json()["temp"])', tests: [["kazan"], ["sochi"]], need: [/\.json\(/], rule: "возьми температуру из ответа сервера.", note: "Ответ превратили в словарь и взяли значение по ключу." },
    { badge: "данные в деле", prompt: "Спроси город, `kazan` или `sochi`. Если на сервере температура ниже нуля, выведи «Надень шапку», иначе «Можно без шапки».", sol: 'import requests\ncity = input("Город: ")\nr = requests.get("https://school.example/weather/" + city)\nif r.json()["temp"] < 0:\n    print("Надень шапку")\nelse:\n    print("Можно без шапки")', tests: [["kazan"], ["sochi"]], need: [/\.json\(/], rule: "возьми температуру из ответа сервера.", note: "Так работают приложения погоды: спрашивают сервер и решают, что показать." },
    { badge: "исправь ошибку", prompt: "Библиотека установлена, а программа падает. Исправь её.", start: "from num2words import num2word\nprint(num2word(8, lang=\"ru\"))", sol: 'from num2words import num2words\nprint(num2words(8, lang="ru"))', need: [/num2words\(/], rule: "используй num2words.", note: "ImportError: в библиотеке нет такого имени. Не хватало буквы s." },
    { badge: "две библиотеки", prompt: "Спроси число очков и выведи: картинку `:trophy:`, пробел и число словами по-русски.", sol: 'import emoji\nfrom num2words import num2words\nn = int(input("Очки: "))\nprint(emoji.emojize(":trophy:"), num2words(n, lang="ru"))', tests: [["10"], ["250"]], need: [/emojize\(/, /num2words\(/], rule: "используй обе библиотеки.", note: "В одной программе можно подключить сколько угодно библиотек." },
  ],
  cards: [
    ["Команду pip install пишут внутри программы на Python.", false, "Нет, в командной строке. В программе пишут import."],
    ["После установки библиотеку всё равно нужно подключить через import.", true, "Да, в каждой программе, где она нужна."],
    ["Устанавливать библиотеку нужно перед каждым запуском программы.", false, "Нет, один раз на компьютер."],
    ["ModuleNotFoundError может значить, что библиотеку не установили.", true, "Да, или что ошиблись в её имени."],
    ["Библиотеку random тоже ставят через pip.", false, "Нет, она встроенная и уже есть в Python."],
    ["Ответ сервера 404 значит, что страница не найдена.", true, "Да, а 200 — что всё хорошо."],
    ["r.json() превращает ответ сервера в словарь.", true, "Да, если сервер прислал данные."],
    ["Любую библиотеку из интернета можно ставить не глядя.", false, "Нет, бывают опасные подделки. Проверяй имя и спрашивай взрослых."],
    ["pip list показывает установленные библиотеки.", true, "Да, вместе с номерами версий."],
    ["num2words(5, lang=\"ru\") вернёт «пять».", true, "Да, lang выбирает язык."],
  ],
};
