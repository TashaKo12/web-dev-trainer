import { useState } from "react";
import { GraduationCap, Hourglass, LockKeyhole, LogIn, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { syncNow } from "../lib/cloud";
import { HUB_URL } from "../lib/cloudConfig";

/** Shown instead of a trainer until the visitor signs in on the course page. */
export function SignInGate() {
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-[#e6e7ee] bg-white p-8 text-center shadow-sm sm:p-10 dark:border-slate-800">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-lg">
        <LockKeyhole className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <h1 className="mb-3 text-2xl font-extrabold text-slate-800 sm:text-3xl">Сначала войди в аккаунт</h1>
      <p className="mb-6 text-slate-600">
        Тренажёры открываются после входа: так твои уровни, очки и время занятий сохранятся, а прогресс можно будет открыть
        на любом компьютере. Войди по коду участника или создай аккаунт — это займёт минуту.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <a
          href={`${HUB_URL}#login`}
          className="inline-flex items-center gap-2 rounded-lg bg-[#4d16c9] hover:bg-[#4514b5] px-6 py-2.5 text-sm font-bold text-white shadow hover:opacity-90"
        >
          <LogIn className="h-4 w-4" strokeWidth={2} />
          Войти или создать аккаунт
        </a>
        <a
          href={`${HUB_URL}#teacher`}
          className="inline-flex items-center gap-2 rounded-full border-2 border-slate-200 px-5 py-2 text-sm font-bold text-slate-600 hover:border-indigo-200 hover:text-indigo-600"
        >
          <GraduationCap className="h-4 w-4" strokeWidth={2} />
          Вход педагога
        </a>
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Без входа открыты:{" "}
        {[["/hello", "Привет, Пиксель!"], ["/typing", "Быстрые пальцы"], ["/internet", "Как появился интернет"]].map(([to, title], i) => (
          <span key={to}>
            {i > 0 && ", "}
            <Link to={to} className="font-bold text-indigo-600 underline">{title}</Link>
          </span>
        ))}
        .
      </p>
    </div>
  );
}

/** Shown instead of a trainer while a new account waits for the teacher's approval. */
export function ApprovalGate({ teacher }: { teacher: string | null }) {
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  async function check() {
    setBusy(true);
    try {
      await syncNow(); // the answer from the server also says whether the account is approved
    } finally {
      setBusy(false);
      setChecked(true);
    }
  }
  return (
    <div className="mx-auto max-w-xl rounded-xl border border-[#e6e7ee] bg-white p-8 text-center shadow-sm sm:p-10 dark:border-slate-800">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-lg">
        <Hourglass className="h-7 w-7" strokeWidth={1.75} />
      </div>
      <h1 className="mb-3 text-2xl font-extrabold text-slate-800 sm:text-3xl">Ждём подтверждения</h1>
      <p className="mb-6 text-slate-600">
        Аккаунт создан. {teacher ? <>Педагог <b className="text-slate-800">{teacher}</b> подтвердит</> : "Педагог подтвердит"} регистрацию — и тренажёры откроются. Обычно это
        происходит на ближайшем занятии.
      </p>
      <button
        type="button"
        onClick={check}
        disabled={busy}
        className="inline-flex items-center gap-2 rounded-lg bg-[#4d16c9] px-6 py-2.5 text-sm font-bold text-white shadow hover:bg-[#4514b5] disabled:opacity-60"
      >
        <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} strokeWidth={2} />
        Проверить ещё раз
      </button>
      <p className="mt-3 min-h-[1.25rem] text-sm text-slate-500" aria-live="polite">
        {checked && !busy && "Пока не подтверждено."}
      </p>
    </div>
  );
}
