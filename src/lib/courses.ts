import { trainers } from "../trainers/registry";

// Stages (years of study) and the courses a teacher opens to a student.
// The same ids live in the database (course_ids in the newest supabase/update-*.sql that has it) and on the course page.

export type CourseId = "quest" | "logic" | "keys" | "spark" | "web1" | "web2" | "python" | "js" | "sql";
export type Stage = 1 | 2 | 3;

export const COURSES: { id: CourseId; title: string; stage: Stage }[] = [
  { id: "quest", title: "Тайна станции", stage: 1 },
  { id: "logic", title: "Остров загадок", stage: 1 },
  { id: "keys", title: "Клавиатура Пикселя", stage: 1 },
  { id: "spark", title: "Искра: почини робота", stage: 1 },
  { id: "web1", title: "Веб-разработка, 1 курс", stage: 2 },
  { id: "web2", title: "Веб-разработка, 2 курс", stage: 2 },
  { id: "python", title: "Python", stage: 2 },
  { id: "js", title: "JavaScript: синтаксис", stage: 2 },
  { id: "sql", title: "Программирование на SQL", stage: 3 },
];

export const STAGES: { stage: Stage; label: string; note: string }[] = [
  { stage: 1, label: "Тайна станции, Остров загадок, Клавиатура Пикселя, Искра", note: "игры с роботом Пикселем" },
  { stage: 2, label: "Веб-разработка (1 и 2 курс), Python, JavaScript", note: "настоящие языки: HTML, CSS, JavaScript, Python" },
  { stage: 3, label: "Программирование на SQL", note: "8–11 классы и СПО: базы данных и SQL" },
];

export const coursesOfStage = (s: Stage) => COURSES.filter((c) => c.stage === s);
export const courseTitle = (id: string) => COURSES.find((c) => c.id === id)?.title ?? id;
export const isStage = (n: unknown): n is Stage => n === 1 || n === 2 || n === 3;

/** «0 ступень»: open to everybody, even without an account. */
const FREE = ["typing", "internet", "hello"];
export const isFree = (path: string) => FREE.includes(path.split("/")[1] ?? "");

/** Which course a page belongs to; null — the page is open to everyone signed in (courses list, progress). */
export function courseOfPath(path: string): CourseId | null {
  const first = path.split("/")[1] ?? "";
  if (["quest", "beacon", "mine", "port"].includes(first)) return "quest";
  if (first === "logic") return "logic";
  if (first === "keys") return "keys";
  if (first === "spark") return "spark";
  if (first === "python") return "python";
  if (first === "js") return "js";
  if (first === "sql") return "sql";
  const t = trainers.find((x) => x.path === path);
  if (t && (t.section === "html" || t.section === "css" || t.section === "js")) return t.course === 2 ? "web2" : "web1";
  return null;
}

// Kept outside "wdt:" (like "cloud-pending"), so it never goes into the progress itself.
// No key: the server is not updated yet — everything stays open, as before.
export const COURSES_KEY = "cloud-courses";
/** "1".."3" — the stage; "0" — the student has not told it yet (asked at the next visit). */
export const STAGE_KEY = "cloud-stage";

export type Access = { stage: Stage | null; courses: CourseId[] | null };

export function readAccess(): Access {
  try {
    const s = Number(localStorage.getItem(STAGE_KEY));
    const raw = localStorage.getItem(COURSES_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : null;
    return {
      stage: isStage(s) ? s : null,
      courses: Array.isArray(list) ? (list.filter((c) => COURSES.some((x) => x.id === c)) as CourseId[]) : null,
    };
  } catch {
    return { stage: null, courses: null };
  }
}

/** Saves what the server said. Returns true when something changed. */
export function writeAccess(found: { stage?: unknown; courses?: unknown } | null | undefined): boolean {
  const snapshot = () => {
    try {
      return JSON.stringify([localStorage.getItem(STAGE_KEY), localStorage.getItem(COURSES_KEY)]);
    } catch {
      return "";
    }
  };
  const before = snapshot();
  try {
    if (found && "courses" in found && Array.isArray(found.courses)) {
      localStorage.setItem(COURSES_KEY, JSON.stringify(found.courses));
      localStorage.setItem(STAGE_KEY, isStage(found.stage) ? String(found.stage) : "0");
    } else {
      localStorage.removeItem(COURSES_KEY);
      localStorage.removeItem(STAGE_KEY);
    }
  } catch {
    // storage blocked
  }
  return before !== snapshot();
}

/** The student has not told the stage yet, and the server can store it. */
export function needsStage() {
  try {
    return localStorage.getItem(STAGE_KEY) === "0";
  } catch {
    return false;
  }
}

export function clearAccess() {
  try {
    localStorage.removeItem(COURSES_KEY);
    localStorage.removeItem(STAGE_KEY);
  } catch {
    // nothing stored
  }
}
