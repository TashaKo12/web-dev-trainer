import { useEffect, useState } from "react";
import { MessageCircleQuestion } from "lucide-react";
import { checkOwner, getAdminSession, useAccount } from "../lib/cloud";
import { answerRequest, listTeachers, myRequests, type Teacher, type TeacherRequest } from "../lib/teachers";
import { TeacherPicker } from "./MyTeacher";

const FIELD =
  "w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-300";

/**
 * A teacher asked this student to check their data. Shown once per visit when the site opens;
 * «Позже» hides it until the next visit, an answer closes the request on the server.
 */
export function TeacherRequestDialog() {
  const account = useAccount();
  const [queue, setQueue] = useState<TeacherRequest[]>([]);
  const [teachers, setTeachers] = useState<{ list: Teacher[]; mine: string | null }>({ list: [], mine: null });

  useEffect(() => {
    if (!account || getAdminSession()) return;
    let live = true;
    myRequests().then(async (list) => {
      if (!live || !list.length) return;
      if (list.some((r) => r.fields.includes("teacher"))) {
        const t = await listTeachers().catch(() => null);
        if (!live) return;
        if (t) setTeachers({ list: t.teachers, mine: t.mine });
      }
      setQueue(list);
    });
    return () => {
      live = false;
    };
  }, [account?.code]);

  const req = queue[0];
  if (!req || !account) return null;
  return <RequestForm key={req.id} req={req} owner={account.owner} teachers={teachers.list} mine={teachers.mine} onDone={() => setQueue((q) => q.slice(1))} onLater={() => setQueue([])} />;
}

function RequestForm({
  req,
  owner,
  teachers,
  mine,
  onDone,
  onLater,
}: {
  req: TeacherRequest;
  owner: { name: string; surname3: string } | null;
  teachers: Teacher[];
  mine: string | null;
  onDone: () => void;
  onLater: () => void;
}) {
  const askName = req.fields.includes("name");
  const askTeacher = req.fields.includes("teacher") && teachers.length > 0;
  const [name, setName] = useState(owner?.name ?? "");
  const [surname, setSurname] = useState(owner?.surname3 ?? "");
  const [teacher, setTeacher] = useState<string | null>(mine);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (askName) {
      const problem = checkOwner(name, surname);
      if (problem) return setError(problem);
    }
    if (askTeacher && !teacher) return setError("Выбери педагога.");
    if (req.question && !answer.trim()) return setError("Напиши ответ педагогу.");
    setBusy(true);
    setError(null);
    try {
      await answerRequest(req.id, {
        name: askName ? name.trim() : undefined,
        surname3: askName ? surname.trim() : undefined,
        teacher: askTeacher ? teacher : undefined,
        answer: req.question ? answer.trim() : undefined,
      });
      onDone();
    } catch {
      setError("Не получилось отправить. Проверь интернет и попробуй ещё раз.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="teacher-request-title">
      <form
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <MessageCircleQuestion className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <h2 id="teacher-request-title" className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
            {req.teacher} просит уточнить данные
          </h2>
        </div>

        <div className="space-y-4">
          {req.question && (
            <div className="space-y-2">
              <p className="whitespace-pre-wrap rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{req.question}</p>
              <label className="block">
                <span className="mb-1 block text-xs font-bold text-slate-500">Твой ответ</span>
                <textarea value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={1000} rows={3} className={FIELD} />
              </label>
            </div>
          )}

          {askName && (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">Проверь, правильно ли записаны имя и фамилия. Если нет — исправь.</p>
              <div className="flex gap-2">
                <label className="flex-1">
                  <span className="mb-1 block text-xs font-bold text-slate-500">Имя</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} className={FIELD} />
                </label>
                <label className="w-28">
                  <span className="mb-1 block text-xs font-bold text-slate-500">3 буквы фамилии</span>
                  <input value={surname} onChange={(e) => setSurname(e.target.value)} maxLength={3} className={FIELD} />
                </label>
              </div>
            </div>
          )}

          {askTeacher && (
            <div className="space-y-2">
              <p className="text-sm text-slate-600">С каким педагогом ты занимаешься?</p>
              <TeacherPicker teachers={teachers} value={teacher} onChange={setTeacher} disabled={busy} />
            </div>
          )}
        </div>

        {error && <p className="mt-3 text-sm font-bold text-rose-600">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#4d16c9] px-5 py-2 text-sm font-bold text-white shadow hover:bg-[#4514b5] disabled:opacity-50"
          >
            {busy ? "Отправляю…" : "Отправить"}
          </button>
          <button type="button" onClick={onLater} className="rounded-full border-2 border-slate-200 px-4 py-2 text-sm font-bold text-slate-600">
            Позже
          </button>
        </div>
      </form>
    </div>
  );
}
