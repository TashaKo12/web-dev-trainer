import { ROWS } from "../keys/data";

// The typing speed trainer: levels, texts and which key types which letter.

export type Lang = "ru" | "en";

export type TypingLevel = {
  id: string;
  title: string;
  note: string;
  /** Speed for the third star and for Pixel's run, characters per minute. */
  goal: number;
  /** Time trial: type as much as you can in so many seconds. */
  seconds?: number;
  text: () => string;
};

const shuffle = <T,>(list: T[]): T[] => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const some = (list: string[], n: number) => {
  let out: string[] = [];
  while (out.length < n) out = [...out, ...shuffle(list)];
  return out.slice(0, n).join(" ");
};

const RU_HOME = ["фыва", "олдж", "вал", "лава", "вода", "дол", "лов", "жало", "фара", "пар", "правда", "повар", "олово", "дрова", "пол", "рад", "жар", "лапа", "ров", "двор"];
const RU_TOP = ["кот", "енот", "урок", "цвет", "шут", "щука", "куст", "зонт", "тигр", "грузик", "цирк", "кегли", "йогурт", "лето", "рука", "утро", "ветер", "город", "цель", "звук"];
const RU_BOTTOM = ["мяч", "сыр", "чай", "июнь", "обои", "бобы", "миска", "часы", "юла", "соль", "яма", "быт", "меч", "бант", "чибис", "имя", "место", "ясень", "юбка"];
const RU_WORDS = ["экран", "робот", "мышка", "буква", "число", "файл", "папка", "ссылка", "сайт", "игра", "пиксель", "кнопка", "клавиша", "программа", "курсор", "картинка", "пароль", "станция", "ключ", "команда", "сеть", "страница", "видео", "музыка", "облако"];
const RU_LINES = [
  "Пиксель живёт на космической станции.",
  "Каждая картинка на экране собрана из точек.",
  "Смотри на экран, а не на руки.",
  "Сначала печатай точно, а скорость придёт сама.",
  "Робот учится каждый день, и ты тоже.",
  "Программист пишет команды, а компьютер их выполняет.",
  "Ошибка помогает понять, что исправить.",
  "Хороший пароль длинный, и его никто не знает.",
];

const EN_HOME = ["asdf", "jkl", "sad", "dad", "fall", "glass", "flag", "hall", "salad", "lash", "gas", "half", "ask", "flash", "dash", "all", "lad", "shall"];
const EN_TOP = ["tree", "wet", "your", "quiet", "report", "type", "power", "write", "tower", "pie", "route", "top", "try", "we", "party", "quest", "it", "out"];
const EN_BOTTOM = ["box", "van", "zebra", "cabin", "mix", "nice", "back", "bench", "zoom", "exam", "comb", "even", "move", "clock", "number", "cave"];
const EN_WORDS = ["screen", "mouse", "code", "game", "robot", "pixel", "button", "link", "page", "print", "while", "input", "color", "image", "table", "style", "header", "footer", "string", "number", "true", "false", "return", "list"];
const EN_LINES = [
  "Pixel is a small robot.",
  "Every picture is made of dots.",
  "Look at the screen, not at your hands.",
  "Type slowly first, then go faster.",
  "Code is a list of clear commands.",
  "A good game starts with a good idea.",
  "The internet connects people all over the world.",
];

export const LEVELS: Record<Lang, TypingLevel[]> = {
  ru: [
    { id: "ru-1", title: "Средний ряд", note: "Ф Ы В А и О Л Д Ж — здесь пальцы отдыхают.", goal: 60, text: () => some(RU_HOME, 14) },
    { id: "ru-2", title: "Верхний ряд", note: "Добавляем Й Ц У К Е Н Г Ш Щ З.", goal: 70, text: () => some(RU_TOP, 14) },
    { id: "ru-3", title: "Нижний ряд", note: "Добавляем Я Ч С М И Т Ь Б Ю.", goal: 70, text: () => some(RU_BOTTOM, 14) },
    { id: "ru-4", title: "Компьютерные слова", note: "Все буквы вместе.", goal: 90, text: () => some(RU_WORDS, 14) },
    { id: "ru-5", title: "Целые фразы", note: "Большие буквы, запятые и точки.", goal: 110, text: () => some(RU_LINES, 3) },
    { id: "ru-60", title: "Гонка на минуту", note: "Печатай 60 секунд и побей свой рекорд.", goal: 120, seconds: 60, text: () => some(RU_WORDS, 160) },
  ],
  en: [
    { id: "en-1", title: "Средний ряд", note: "A S D F и J K L — здесь пальцы отдыхают.", goal: 60, text: () => some(EN_HOME, 14) },
    { id: "en-2", title: "Верхний ряд", note: "Добавляем Q W E R T Y U I O P.", goal: 70, text: () => some(EN_TOP, 14) },
    { id: "en-3", title: "Нижний ряд", note: "Добавляем Z X C V B N M.", goal: 70, text: () => some(EN_BOTTOM, 14) },
    { id: "en-4", title: "Слова программиста", note: "Эти слова встретятся тебе в коде.", goal: 90, text: () => some(EN_WORDS, 14) },
    { id: "en-5", title: "Целые фразы", note: "Большие буквы, запятые и точки.", goal: 110, text: () => some(EN_LINES, 3) },
    { id: "en-60", title: "Гонка на минуту", note: "Печатай 60 секунд и побей свой рекорд.", goal: 120, seconds: 60, text: () => some(EN_WORDS, 160) },
  ],
};

export const findLevel = (id: string | undefined) => {
  for (const lang of ["ru", "en"] as const) {
    const i = LEVELS[lang].findIndex((l) => l.id === id);
    if (i >= 0) return { lang, level: LEVELS[lang][i], next: LEVELS[lang][i + 1] ?? null };
  }
  return null;
};

type Press = { code: string; shift: boolean };
const SIGNS: Record<Lang, Record<string, Press>> = {
  ru: { " ": { code: "Space", shift: false }, ".": { code: "Slash", shift: false }, ",": { code: "Slash", shift: true } },
  en: { " ": { code: "Space", shift: false }, ".": { code: "Period", shift: false }, ",": { code: "Comma", shift: false } },
};
const LETTERS: Record<Lang, Map<string, string>> = {
  ru: new Map(ROWS.flat().filter((k) => /^[А-ЯЁ]$/.test(k.label)).map((k) => [k.label, k.code])),
  en: new Map(ROWS.flat().filter((k) => /^[A-Z]$/.test(k.latin ?? "")).map((k) => [k.latin!, k.code])),
};

/** The key (and Shift) that types this character. */
export function pressFor(lang: Lang, ch: string): Press | null {
  const sign = SIGNS[lang][ch];
  if (sign) return sign;
  // «ё» is usually typed as «е»
  const code = LETTERS[lang].get(ch.toUpperCase().replace("Ё", "Е"));
  return code ? { code, shift: ch !== ch.toLowerCase() } : null;
}

/** The pressed key types the expected character — also when the computer is switched to the other alphabet. */
export function isRight(lang: Lang, expected: string, e: { key: string; code: string; shiftKey: boolean }) {
  if (e.key === expected) return true;
  const p = pressFor(lang, expected);
  return !!p && p.code === e.code && p.shift === e.shiftKey;
}

const FINGERS: [string, string[]][] = [
  ["pinkyL", ["Backquote", "Digit1", "KeyQ", "KeyA", "KeyZ"]],
  ["ringL", ["Digit2", "KeyW", "KeyS", "KeyX"]],
  ["middleL", ["Digit3", "KeyE", "KeyD", "KeyC"]],
  ["indexL", ["Digit4", "Digit5", "KeyR", "KeyT", "KeyF", "KeyG", "KeyV", "KeyB"]],
  ["indexR", ["Digit6", "Digit7", "KeyY", "KeyU", "KeyH", "KeyJ", "KeyN", "KeyM"]],
  ["middleR", ["Digit8", "KeyI", "KeyK", "Comma"]],
  ["ringR", ["Digit9", "KeyO", "KeyL", "Period"]],
  ["pinkyR", ["Digit0", "Minus", "Equal", "KeyP", "BracketLeft", "BracketRight", "Semicolon", "Quote", "Slash"]],
  ["thumb", ["Space"]],
];
export const FINGER_OF = new Map(FINGERS.flatMap(([f, codes]) => codes.map((c) => [c, f] as const)));
export const FINGER_NAME: Record<string, string> = {
  pinkyL: "левый мизинец",
  ringL: "левый безымянный",
  middleL: "левый средний",
  indexL: "левый указательный",
  indexR: "правый указательный",
  middleR: "правый средний",
  ringR: "правый безымянный",
  pinkyR: "правый мизинец",
  thumb: "большой палец",
};

export function result(typed: number, errors: number, ms: number) {
  const speed = ms > 0 ? Math.round((typed * 60000) / ms) : 0;
  const accuracy = typed + errors ? Math.round((typed * 100) / (typed + errors)) : 100;
  return { speed, accuracy };
}

/** 1 — finished, 2 — few mistakes, 3 — few mistakes and as fast as Pixel. */
export const starsOf = (speed: number, accuracy: number, goal: number) => (accuracy >= 90 ? (speed >= goal ? 3 : 2) : 1);
