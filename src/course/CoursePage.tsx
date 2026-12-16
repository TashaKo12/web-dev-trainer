import { Fragment, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { TerminalSquare } from "lucide-react";
import { CompletionBanner } from "../components/CompletionBanner";
import { LevelShell } from "../components/LevelShell";
import { RichText } from "../components/RichText";
import { SectionHeading } from "../components/SectionHeading";
import { TopicSlider } from "../components/TopicSlider";
import { TrainerHero } from "../components/TrainerHero";
import { TrueFalseDeck } from "../components/TrueFalseDeck";
import { useTaskStepper } from "../components/useTaskStepper";
import { ResetDraft, useDraft } from "../lib/drafts";
import { NPM, runJs } from "../jscore/engine";
import { CodeEditor, RunButton, TerminalView } from "../python/CodeTerminal";
import { PACKAGES, runPython, type RunResult } from "../python/interpreter";
import { MissionBoard, MissionFeedback, MissionGoal, RobotSays } from "../python/MissionBoard";
import { describeFailure, ExpectedList } from "../python/PythonTopic";
import { theorySlides, type Example, type Part } from "../python/PythonTheory";
import { trainers } from "../trainers/registry";
import { checksOf, fits, ruleOk, sample, TRIES, type Check, type Lang, type LevelSpec, type MissionSpec, type TopicSpec } from "./spec";

// The page of a topic described by a TopicSpec, in Python or in JavaScript:
// theory → game missions → practice → true/false cards. The student's code really runs.

// ── packages «installed» in the command line: until the page is closed ──
let installed: ReadonlySet<string> = new Set<string>();
const watchers = new Set<() => void>();
function setInstalled(next: Set<string>) {
  installed = next;
  watchers.forEach((w) => w());
}
const useInstalled = () =>
  useSyncExternalStore(
    (w) => {
      watchers.add(w);
      return () => {
        watchers.delete(w);
      };
    },
    () => installed,
  );

const isMissing = (r: RunResult) => r.error?.type === "ModuleNotFoundError" || r.error?.type === "ModuleNotFound";

const run = (lang: Lang, code: string, inputs: string[]): Promise<RunResult> =>
  lang === "js" ? runJs(code, inputs, [...installed]) : Promise.resolve(runPython(code, inputs, [...installed]));

/** `code` inside a text. */
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split("`").map((t, i) => (i % 2 ? <code key={i} className="rounded bg-slate-100 px-1 font-mono text-[0.92em] text-slate-800">{t}</code> : <Fragment key={i}>{t}</Fragment>))}
    </>
  );
}

/** Where packages are installed: understands «pip install name» or «npm install name». */
function CommandLine({ lang }: { lang: Lang }) {
  const have = useInstalled();
  const [text, setText] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const tool = lang === "js" ? "npm" : "pip";
  const known: Record<string, string> = lang === "js" ? NPM : Object.fromEntries(Object.entries(PACKAGES).map(([k, v]) => [k, v.version]));

  function answer(cmd: string): string[] {
    const w = cmd.trim().replace(/^python(3)? -m /, "").split(/\s+/);
    const name = w[2];
    if (w[0] !== tool && w[0] !== `${tool}3`) {
      const other = lang === "js" ? "pip" : "npm";
      return [w[0] === other ? `${other} — это для ${lang === "js" ? "Python" : "JavaScript"}. Здесь нужен ${tool}.` : `Команда «${w[0]}» не найдена. Попробуй: ${tool} install имя`];
    }
    if (w[1] === "list" || w[1] === "ls") return [...have].filter((n) => known[n]).map((n) => `${n} ${known[n]}`).concat([...have].some((n) => known[n]) ? [] : ["(пока ничего не установлено)"]);
    if (w[1] === "uninstall" && name && have.has(name)) {
      setInstalled(new Set([...have].filter((n) => n !== name)));
      return [tool === "pip" ? `Successfully uninstalled ${name}-${known[name]}` : "removed 1 package"];
    }
    if (w[1] !== "install" && !(tool === "npm" && w[1] === "i")) return [`Не понимаю «${w[1] ?? ""}». Чтобы установить библиотеку: ${tool} install имя`];
    if (!name) return [tool === "pip" ? "ERROR: You must give at least one requirement to install" : "Напиши имя пакета после install"];
    if (!known[name]) return tool === "pip" ? [`ERROR: No matching distribution found for ${name}`, `В тренажёре есть: ${Object.keys(known).join(", ")}`] : [`npm error 404 '${name}' is not in this registry.`, `В тренажёре есть: ${Object.keys(known).join(", ")}`];
    if (have.has(name)) return [tool === "pip" ? `Requirement already satisfied: ${name}` : "up to date"];
    setInstalled(new Set([...have, name]));
    return tool === "pip" ? [`Collecting ${name}`, `Successfully installed ${name}-${known[name]}`] : ["added 1 package", `+ ${name}@${known[name]}`];
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-950">
      <p className="flex items-center gap-2 border-b border-slate-800 px-4 py-2 font-mono text-[0.6875rem] text-slate-400">
        <TerminalSquare className="h-3.5 w-3.5" strokeWidth={2} /> командная строка: здесь устанавливают библиотеки
      </p>
      <div className="px-4 py-3 font-mono text-sm leading-relaxed">
        <div aria-live="polite">
          {log.slice(-8).map((l, i) => (
            <div key={i} className={`whitespace-pre-wrap break-words ${l.startsWith("$") ? "text-slate-400" : /ERROR|error|не найдена|Не понимаю/.test(l) ? "text-rose-300" : "text-emerald-200"}`}>
              {l}
            </div>
          ))}
        </div>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            setLog([...log, `$ ${text.trim()}`, ...answer(text)]);
            setText("");
          }}
        >
          <span className="text-slate-500">$</span>
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label={`Командная строка: ${tool} install`}
            placeholder={`${tool} install …`}
            autoCapitalize="off"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent text-amber-200 caret-emerald-300 outline-none placeholder:text-slate-600"
          />
          <button type="submit" className="rounded border border-slate-600 px-2.5 py-0.5 text-xs font-bold text-slate-300 hover:text-white">Enter</button>
        </form>
      </div>
    </div>
  );
}

/** Runs a program and lets the student answer its questions one at a time; a late answer of an old run is ignored. */
function useRunner(lang: Lang) {
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [now] = useState({ ticket: 0, code: "", answers: [] as string[] });
  async function go(code: string, answers: string[]) {
    const mine = ++now.ticket;
    now.code = code;
    now.answers = answers;
    setRunning(true);
    const r = await run(lang, code, answers);
    if (mine !== now.ticket) return null;
    setResult(r);
    setRunning(false);
    return r;
  }
  return { result, running, start: (code: string) => go(code, []), answer: (text: string) => go(now.code, [...now.answers, text]) };
}

/** The first check the code fails, with what it did; null — everything is right. */
async function verify(lang: Lang, code: string, checks: Check[]): Promise<{ check: Check; result: RunResult; failed: boolean }> {
  let first: RunResult | null = null;
  for (const check of checks)
    for (let i = 0; i < (check.like ? TRIES : 1); i++) {
      const result = await run(lang, code, check.inputs);
      first ??= result;
      if (!fits(result, check)) return { check, result, failed: true };
    }
  return { check: checks[0], result: first!, failed: false };
}

const COLORS = { py: "from-violet-500 to-sky-500", js: "from-amber-500 to-orange-500" };

function Mission({ lang, m, packages, isDone, onComplete, onMistake }: { lang: Lang; m: MissionSpec; packages: string[]; isDone: boolean; onComplete: () => void; onMistake: () => void }) {
  const [code, setCode] = useDraft(m.start ?? "");
  const runner = useRunner(lang);
  const checks = useMemo(() => checksOf(lang, m, packages), [lang, m, packages]);
  const [solved, setSolved] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  async function look(r: RunResult | null, source: string) {
    setHint(null);
    if (!r || r.waiting || !source.trim() || isMissing(r)) return;
    if (r.error) return isDone ? undefined : onMistake();
    const v = await verify(lang, source, checks);
    if (!v.failed && ruleOk(lang, m, source)) {
      setSolved(true);
      return onComplete();
    }
    setHint(v.failed ? `${describeFailure(v.result, v.check)}\nПодсказка. ${m.hint}` : `Результат верный! Осталось условие: ${m.rule ?? m.hint}`);
    if (v.failed && !isDone) onMistake();
  }
  const go = async () => look(await runner.start(code), code);

  const r = runner.result;
  const last = r?.printed.replace(/\n$/, "").split("\n").pop();
  const speech = !r ? null : r.error ? "…ой, я не понял команду" : r.waiting ? r.prompts[r.prompts.length - 1]?.trim() || "…жду ответа" : last || "Готово!";
  const one = checks[0];
  return (
    <div className="space-y-4">
      <p className="text-slate-600"><Inline text={m.body} /></p>
      <MissionGoal>
        <p className="font-bold">Цель миссии:</p>
        {m.tests ? (
          <p className="mt-1">Запусти и ответь роботу. Например: {one.inputs.join(", ")} → {one.expected}</p>
        ) : (
          <>
            <p className="mt-1">В консоли должно появиться:</p>
            <pre className="mt-1 whitespace-pre-wrap font-mono">{one.expected}</pre>
          </>
        )}
        {m.rule && <p className="mt-1">Условие: {m.rule}</p>}
      </MissionGoal>
      {packages.length > 0 && <CommandLine lang={lang} />}
      <RobotSays text={speech} />
      <CodeEditor lang={lang} value={code} onChange={setCode} onRun={go} />
      <div className="flex flex-wrap items-center gap-3">
        <RunButton onClick={go} disabled={runner.running} />
        <MissionFeedback solved={solved} isDone={isDone} hint={hint} />
        <ResetDraft value={code} start={m.start ?? ""} onReset={setCode} />
      </div>
      <TerminalView lang={lang} result={r} onAnswer={async (t) => look(await runner.answer(t), code)} />
    </div>
  );
}

function Level({ lang, l, packages, onResult }: { lang: Lang; l: LevelSpec; packages: string[]; onResult: (ok: boolean) => void }) {
  const [code, setCode] = useDraft(l.start ?? "");
  const runner = useRunner(lang);
  const checks = useMemo(() => checksOf(lang, l, packages), [lang, l, packages]);
  const [checked, setChecked] = useState<{ result: RunResult; check: Check; failed: boolean } | null>(null);
  const [checking, setChecking] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  async function check() {
    setNote(null);
    setChecking(true);
    const v = await verify(lang, code, checks);
    setChecking(false);
    // neither a forgotten installation nor another way to the right answer is a mistake: the student fixes it and goes on
    if (isMissing(v.result)) return setNote(v.result.error!.hint);
    if (!v.failed && !ruleOk(lang, l, code)) return setNote(`Результат верный! Осталось выполнить условие: ${l.rule ?? "прочитай задание ещё раз."} Исправь и проверь снова — это не ошибка.`);
    setChecked(v);
    onResult(!v.failed);
  }

  return (
    <div className="space-y-4">
      <p className="text-sm font-semibold text-slate-700"><Inline text={l.prompt} /></p>
      {l.rule && <p className="text-sm text-slate-600"><b>Условие:</b> {l.rule}</p>}
      <div className="rounded-2xl bg-slate-50 p-3 text-sm">
        <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">Что должно получиться</p>
        {l.tests ? <ExpectedList tests={checks} /> : <pre className="whitespace-pre-wrap rounded-xl bg-slate-950 px-3 py-2 font-mono text-emerald-200">{checks[0].expected || "(ничего)"}</pre>}
      </div>
      {packages.length > 0 && !checked && <CommandLine lang={lang} />}
      <CodeEditor lang={lang} value={code} onChange={setCode} onRun={() => runner.start(code)} disabled={!!checked} />
      {!checked && (
        <div className="flex flex-wrap items-center gap-3">
          <RunButton onClick={() => runner.start(code)} disabled={runner.running} />
          <button type="button" onClick={check} disabled={!code.trim() || checking} className={`rounded-full bg-gradient-to-r ${COLORS[lang]} px-5 py-2 text-sm font-bold text-white shadow disabled:cursor-not-allowed disabled:opacity-40`}>
            Проверить
          </button>
          <span className="text-xs text-slate-400">{l.tests ? "Проверка запустит программу с разными ответами. Имена переменных — любые." : "Проверяется результат программы. Имена переменных — любые."}</span>
        </div>
      )}
      {note && !checked && <p className="rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-800">{note}</p>}
      {checked ? (
        <div className="space-y-2">
          {checked.failed && <div className="rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-800"><RichText text={describeFailure(checked.result, checked.check)} /></div>}
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">{checked.check.inputs.length ? `Проверка с ответами: ${checked.check.inputs.join(", ")}` : "Результат проверки"}</p>
          <TerminalView lang={lang} result={checked.result} />
        </div>
      ) : (
        <TerminalView lang={lang} result={runner.result} onAnswer={(t) => runner.answer(t)} />
      )}
    </div>
  );
}

function Tasks({ lang, topic }: { lang: Lang; topic: TopicSpec }) {
  const { levels, id, packages = NONE } = topic;
  const stepper = useTaskStepper(levels.length, id);
  const l = levels[stepper.index];
  if (stepper.allAnswered) return <CompletionBanner score={stepper.score} total={levels.length} onRestart={() => stepper.restart()} />;
  return (
    <LevelShell
      total={levels.length}
      index={stepper.index}
      statuses={stepper.statuses}
      status={stepper.status}
      isLast={stepper.isLast}
      badge={l.badge}
      explain={
        <>
          <b>Пример решения</b> (свои переменные можно назвать иначе):
          <RichText text={`\`\`\`\n${l.sol}\n\`\`\`\n${l.note}`} />
        </>
      }
      onJump={stepper.goTo}
      onNext={stepper.goNext}
      nextClassName={`bg-gradient-to-r ${COLORS[lang]}`}
    >
      <Level key={stepper.index} lang={lang} l={l} packages={packages} onResult={(c) => stepper.markResult(c)} />
    </LevelShell>
  );
}
const NONE: string[] = [];

/** What an example shows in the terminal: it is run, so the page cannot lie about the result. */
export function exampleOf(lang: Lang, e: string | [string, string], packages: string[]): Example {
  const [code, note] = typeof e === "string" ? [e, undefined] : e;
  const r = sample(lang, code, [], packages);
  const out = [(r.waiting ? r.output : r.printed).replace(/\n$/, ""), r.error ? `${r.error.type}: ${r.error.message}` : ""].filter(Boolean).join("\n");
  return { code, out, note, error: !!r.error };
}

export function CoursePage({ lang, topic }: { lang: Lang; topic: TopicSpec }) {
  const meta = trainers.find((t) => t.id === topic.id)!;
  const { theory, game, levels, cards, packages = NONE } = topic;
  const parts = useMemo<Part[]>(() => theory.parts.map((p) => ({ title: p.title, text: (<Inline text={p.text} />) as ReactNode, examples: p.ex.map((e) => exampleOf(lang, e, packages)) })), [lang, theory, packages]);
  const statements = useMemo(() => cards.map(([text, answer, explain]) => ({ text, answer, explain })), [cards]);
  return (
    <TopicSlider>
      <TrainerHero icon={meta.icon} title={meta.title} summary={meta.summary} gradient={meta.gradient} section={meta.section} />
      {theorySlides(theory.title, theory.about, parts)}
      <SectionHeading kicker="Игра" title={game.title} description={game.about} />
      <div className="mb-10">
        <MissionBoard
          missions={game.missions.map((m) => ({ title: m.title, render: (p) => <Mission lang={lang} m={m} packages={packages} {...p} /> }))}
          storageKey={meta.missions!.storageKey}
          pointsSource={`missions:${topic.id}`}
          finishText={game.finish}
        />
      </div>
      <SectionHeading kicker="Практика" title="Закрепим" description={`${levels.length} уровней: пиши программу, запускай её и проверяй.`} />
      <div className="mb-10">
        <Tasks lang={lang} topic={topic} />
      </div>
      <SectionHeading kicker="Проверь себя" title="Верно или неверно?" description={`Пролистай ${cards.length} карточек — угадай, где правда, а где нет.`} />
      <TrueFalseDeck statements={statements} accent={meta.gradient} />
    </TopicSlider>
  );
}
