import { Link } from "react-router-dom";
import { CircleCheck } from "lucide-react";
import { getAllProgress } from "../lib/progress";
import { trainers, type TrainerMeta } from "../trainers/registry";

/** Cards of topics under their headings: the contents of the Python and the JavaScript course. */
export function TopicGroups({ groups }: { groups: { title: string; note: string; ids: TrainerMeta["id"][] }[] }) {
  const progress = getAllProgress();
  return (
    <div className="space-y-10">
      {groups.map((g) => (
        <section key={g.title}>
          <h2 className="mb-1 text-xl font-extrabold text-slate-800">{g.title}</h2>
          <p className="mb-5 text-sm text-slate-500">{g.note}</p>
          <div className="grid gap-5 sm:grid-cols-2">
            {g.ids.map((id) => {
              const t = trainers.find((x) => x.id === id)!;
              const p = progress[t.id];
              const Icon = t.icon;
              return (
                <Link
                  key={t.id}
                  to={t.path}
                  className="group relative flex flex-col overflow-hidden rounded-xl border border-[#e6e7ee] bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-[0_16px_40px_rgb(0,0,0,0.1)] dark:border-slate-800"
                >
                  <div className={`absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br ${t.gradient} opacity-15 blur-xl`} />
                  <div className={`mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${t.gradient}`}>
                    <Icon className="h-5 w-5 text-white" strokeWidth={1.75} />
                  </div>
                  <h3 className="mb-1.5 text-lg font-extrabold text-slate-800">{t.title}</h3>
                  <p className="mb-4 flex-1 text-sm text-slate-500">{t.summary}</p>
                  <div className="flex items-center justify-between text-sm font-bold">
                    <span className={`bg-gradient-to-r ${t.gradient} bg-clip-text text-transparent`}>Начать →</span>
                    {p ? (
                      <span className="flex items-center gap-1 text-slate-400">
                        {p.score}/{p.total}
                        <CircleCheck className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>
                    ) : (
                      <span className="text-slate-300">не пройдено</span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
