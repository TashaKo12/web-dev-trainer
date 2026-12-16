import { useState } from "react";
import { GraduationCap, LockKeyhole } from "lucide-react";
import { chooseStage, getAdminSession, useAccount } from "../lib/cloud";
import { courseTitle, STAGES, type Stage } from "../lib/courses";
import { HUB_URL } from "../lib/cloudConfig";

/** The three stages with their courses: a radio list used at sign-up and for students who signed up before. */
export function StagePicker({ value, onChange, disabled }: { value: Stage | null; onChange: (s: Stage) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Ступень обучения" className="space-y-2">
      {STAGES.map(({ stage, label, note }) => {
        const on = value === stage;
        return (
          <button
            key={stage}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(stage)}
            className={`flex w-full items-start gap-3 rounded-xl border-2 p-3 text-left transition disabled:opacity-60 ${
              on ? "border-[#4d16c9] bg-[#f3effe] dark:bg-violet-500/15" : "border-slate-200 bg-white hover:border-indigo-200 dark:bg-slate-900"
            }`}
          >
            <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${on ? "bg-[#4d16c9] text-white" : "bg-slate-100 text-slate-500"}`}>
              {stage}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-extrabold text-slate-800 dark:text-slate-100">
                {stage} ступень — {label}
              </span>
              <span className="block text-xs text-slate-500">{note}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * Students who signed up before the stages appeared are asked once, the next time they open the site.
 * The answer goes to the teacher; only the teacher changes it afterwards.
 */
export function StageDialog() {
  const account = useAccount();
  const [stage, setStage] = useState<Stage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [later, setLater] = useState(false);

  if (!account || account.courses === null || account.stage !== null || later || getAdminSession()) return null;

  async function send() {
    if (!stage) return setError("Выбери свою ступень.");
    setBusy(true);
    setError(null);
    try {
      await chooseStage(stage);
    } catch {
      setError("Не получилось сохранить. Проверь интернет и попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="stage-title">
      <form
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="mb-2 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ece6fd] text-[#4d16c9]">
            <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h2 id="stage-title" className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
            На какой ступени ты сейчас учишься?
          </h2>
        </div>
        <p className="mb-4 text-sm text-slate-600">Выбери один раз — педагог увидит ответ и откроет тебе нужные курсы. Если сомневаешься, спроси педагога.</p>
        <StagePicker value={stage} onChange={setStage} disabled={busy} />
        {error && <p className="mt-3 text-sm font-bold text-rose-600">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy || !stage}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4d16c9] px-5 py-2 text-sm font-bold text-white shadow hover:bg-[#4514b5] disabled:opacity-50"
          >
            {busy ? "Сохраняю…" : "Готово"}
          </button>
          <button type="button" onClick={() => setLater(true)} className="rounded-full border-2 border-slate-200 px-4 py-2 text-sm font-bold text-slate-600">
            Позже
          </button>
        </div>
      </form>
    </div>
  );
}

/** Shown instead of a course the teacher has not opened to this student yet. */
export function CourseClosedGate({ course, open }: { course: string; open: string[] }) {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-[#e6e7ee] bg-white p-8 text-center shadow-sm sm:p-10 dark:border-slate-800">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-slate-400 to-slate-600 text-white shadow-lg">
        <LockKeyhole className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <h1 className="mb-3 text-2xl font-extrabold text-slate-800 sm:text-3xl">Курс пока закрыт</h1>
      <p className="mb-6 text-slate-600">
        «{courseTitle(course)}» откроет педагог. Весь твой прогресс сохранён и никуда не денется.
        {open.length > 0 ? <> Сейчас тебе открыты: {open.map(courseTitle).join(", ")}.</> : " Пока тебе не открыт ни один курс — скажи педагогу."}
      </p>
      <a
        href={HUB_URL}
        className="inline-flex items-center gap-2 rounded-lg bg-[#4d16c9] px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-[#4514b5]"
      >
        К списку курсов
      </a>
    </div>
  );
}
