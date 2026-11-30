import { useEffect, useState } from "react";
import { Check, GraduationCap, LogIn } from "lucide-react";
import { useAccount } from "../lib/cloud";
import { HUB_URL } from "../lib/cloudConfig";
import { listTeachers, setTeacher, TEACHER_CHANGED, type Teacher } from "../lib/teachers";

/** The buttons with the site's teachers; the chosen one is highlighted. Also used in the teacher's request. */
export function TeacherPicker({ teachers, value, onChange, disabled }: { teachers: Teacher[]; value: string | null; onChange: (id: string) => void; disabled?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Педагог" className="flex flex-wrap gap-2">
      {teachers.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={disabled}
            onClick={() => onChange(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-full border-2 px-4 py-2 text-sm font-bold transition disabled:opacity-60 ${
              on ? "border-[#4d16c9] bg-[#4d16c9] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-indigo-300"
            }`}
          >
            {on && <Check className="h-4 w-4" strokeWidth={2.5} />}
            {t.name}
          </button>
        );
      })}
    </div>
  );
}

/** «Педагог» on the student's progress page: choose your teacher from the site's list. */
export function MyTeacher({ className }: { className: string }) {
  const account = useAccount();
  const [teachers, setTeachers] = useState<Teacher[] | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error" | "offline">("idle");

  useEffect(() => {
    let live = true;
    const load = () =>
      listTeachers()
        .then((r) => {
          if (!live) return;
          setTeachers(r.teachers);
          setMine(r.mine);
        })
        .catch(() => live && setState("offline"));
    load();
    // the student picked a teacher in the teacher's request
    window.addEventListener(TEACHER_CHANGED, load);
    return () => {
      live = false;
      window.removeEventListener(TEACHER_CHANGED, load);
    };
  }, [account?.code]);

  async function choose(id: string) {
    const before = mine;
    setMine(id);
    setState("saving");
    try {
      await setTeacher(id);
      setState("saved");
    } catch {
      setMine(before);
      setState("error");
    }
  }

  const chosen = teachers?.find((t) => t.id === mine);
  return (
    <div className={className}>
      <div className="mb-4 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
          <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <h2 className="text-xl font-extrabold text-slate-800">Педагог</h2>
      </div>
      {!account ? (
        <>
          <p className="mb-4 text-sm text-slate-600">Войди в аккаунт — и выбери своего педагога. Он увидит твои успехи.</p>
          <a
            href={`${HUB_URL}#login`}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4d16c9] px-5 py-2 text-sm font-bold text-white shadow hover:bg-[#4514b5]"
          >
            <LogIn className="h-4 w-4" strokeWidth={2} />
            Войти
          </a>
        </>
      ) : state === "offline" ? (
        <p className="text-sm text-slate-500">Список педагогов сейчас не загрузился. Проверь интернет и обнови страницу.</p>
      ) : !teachers ? (
        <p className="text-sm text-slate-500">Загружаю…</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-slate-600">
            {chosen ? (
              <>
                Твой педагог — <b className="text-slate-800">{chosen.name}</b>. Если занимаешься с другим педагогом, выбери его.
              </>
            ) : (
              "Выбери, с каким педагогом ты занимаешься:"
            )}
          </p>
          <TeacherPicker teachers={teachers} value={mine} onChange={choose} disabled={state === "saving"} />
          <p className="mt-3 min-h-[1.25rem] text-xs font-bold" aria-live="polite">
            {state === "saving" && <span className="text-slate-400">Сохраняю…</span>}
            {state === "saved" && <span className="text-emerald-600">Сохранено</span>}
            {state === "error" && <span className="text-rose-600">Не получилось сохранить. Проверь интернет и попробуй ещё раз.</span>}
          </p>
        </>
      )}
    </div>
  );
}
