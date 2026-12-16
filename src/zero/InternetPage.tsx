import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, X } from "lucide-react";
import { PixelFigure } from "../components/PixelBuddy";
import { keepBest, readNumbers, ZERO_KEY } from "./store";

// «Как появился интернет»: nine stops on a time line, each with something to try, and a short quiz.

const MAIN = "inline-flex items-center justify-center gap-2 rounded-lg bg-[#4d16c9] px-5 py-2.5 text-sm font-bold text-white shadow hover:bg-[#4514b5] disabled:opacity-40";
const SECOND = "inline-flex items-center justify-center gap-2 rounded-lg border-2 border-slate-200 px-4 py-2 text-sm font-bold text-slate-600 hover:border-indigo-200 disabled:opacity-40";
const SCREEN = "rounded-2xl bg-slate-900 p-5 text-slate-100 sm:p-6";
const reduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** 1969: two letters of LOGIN went through, then the computer crashed. */
function FirstMessage() {
  const [n, setN] = useState(0);
  const crashed = n >= 3;
  return (
    <div className={SCREEN}>
      <p className="mb-3 text-sm text-slate-300">Ты в университете Лос-Анджелеса. Отправь в Стэнфорд слово LOGIN, по одной букве.</p>
      <div className="mb-4 flex gap-2">
        {[..."LOGIN"].map((ch, i) => (
          <button
            key={ch}
            type="button"
            disabled={i !== n || crashed}
            onClick={() => setN(n + 1)}
            className={`h-12 w-12 rounded-lg border-b-4 font-mono text-xl font-bold ${i < n ? "border-emerald-700 bg-emerald-400 text-emerald-950" : i === n && !crashed ? "border-amber-600 bg-amber-300 text-amber-950" : "border-slate-600 bg-slate-700 text-slate-400"}`}
          >
            {ch}
          </button>
        ))}
      </div>
      <div className="rounded-lg bg-black p-4 font-mono text-emerald-400" aria-live="polite">
        Стэнфорд получил: <b className="text-xl">{"LO".slice(0, n) || "…"}</b>
        {crashed && <span className="mt-2 block text-rose-400">СБОЙ. Компьютер завис на букве G.</span>}
      </div>
      {crashed && <p className="mt-3 text-sm text-slate-300">Так всё и было: первым сообщением в сети стало «LO». Примерно через час компьютер починили и слово дошло целиком.</p>}
    </div>
  );
}

/** 1971: what the @ means. */
function FirstEmail() {
  const [who, setWho] = useState("pixel");
  const [where, setWhere] = useState("station");
  const pick = (title: string, list: string[], value: string, set: (v: string) => void) => (
    <div>
      <p className="mb-2 text-sm text-slate-300">{title}</p>
      <div className="flex flex-wrap gap-2">
        {list.map((v) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)} className={`rounded-lg px-3 py-1.5 font-mono text-sm font-bold ${v === value ? "bg-amber-300 text-amber-950" : "bg-slate-700 text-slate-200 hover:bg-slate-600"}`}>
            {v}
          </button>
        ))}
      </div>
    </div>
  );
  return (
    <div className={SCREEN}>
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        {pick("Кому письмо?", ["pixel", "bolt", "masha"], who, setWho)}
        {pick("На каком компьютере?", ["station", "school", "library"], where, setWhere)}
      </div>
      <p className="break-all rounded-lg bg-black p-4 text-center font-mono text-2xl font-bold">
        {who}<span className="text-amber-300">@</span>{where}
      </p>
      <p className="mt-3 text-sm text-slate-300">Читается так: «{who} на компьютере {where}». Знак @ по-английски произносят «эт», то есть «на». А в России его зовут собакой.</p>
    </div>
  );
}

const NODES: [number, number][] = [[40, 110], [160, 40], [160, 180], [290, 70], [290, 170], [410, 110]];
const ROUTES = [[0, 1, 3, 5], [0, 2, 4, 5], [0, 1, 4, 5], [0, 2, 3, 5]];
const WORD = "ПРИВЕТ";

/** 1983: a message travels in pieces, each by its own road. */
function Packets() {
  // how far every piece has gone, 0…3 roads
  const [gone, setGone] = useState<number[] | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>();
  useEffect(() => () => clearInterval(timer.current), []);
  const speed = [0.03, 0.045, 0.024, 0.05, 0.036, 0.04];
  function send() {
    clearInterval(timer.current);
    if (reduced()) return setGone(speed.map(() => 3));
    setGone(speed.map(() => 0));
    timer.current = setInterval(() => {
      setGone((g) => {
        const next = (g ?? []).map((v, i) => Math.min(3, v + speed[i]));
        if (next.every((v) => v >= 3)) clearInterval(timer.current);
        return next;
      });
    }, 30);
  }
  const at = (i: number): [number, number] => {
    const route = ROUTES[i % ROUTES.length];
    const v = gone?.[i] ?? 0;
    const k = Math.min(2, Math.floor(v));
    const [a, b] = [NODES[route[k]], NODES[route[k + 1]]];
    return [a[0] + (b[0] - a[0]) * (v - k), a[1] + (b[1] - a[1]) * (v - k)];
  };
  const all = gone?.every((v) => v >= 3);
  return (
    <div className={SCREEN}>
      <svg viewBox="0 0 450 215" className="mb-3 w-full" role="img" aria-label="Шесть кусочков сообщения идут через сеть разными дорогами">
        {[[0, 1], [0, 2], [1, 3], [1, 4], [2, 3], [2, 4], [3, 5], [4, 5]].map(([a, b]) => (
          <line key={`${a}${b}`} x1={NODES[a][0]} y1={NODES[a][1]} x2={NODES[b][0]} y2={NODES[b][1]} stroke="#475569" strokeWidth="3" />
        ))}
        {NODES.map(([x, y], i) => (
          <g key={i}>
            <rect x={x - 22} y={y - 17} width="44" height="30" rx="6" fill={i === 0 || i === 5 ? "#7c3aed" : "#334155"} />
            <rect x={x - 9} y={y + 13} width="18" height="5" rx="2" fill="#64748b" />
            <text x={x} y={y + 34} textAnchor="middle" fontSize="12" fill="#cbd5e1">{i === 0 ? "Ты" : i === 5 ? "Друг" : ""}</text>
          </g>
        ))}
        {gone && [...WORD].map((ch, i) => {
          if (gone[i] >= 3) return null;
          const [x, y] = at(i);
          return (
            <g key={i} transform={`translate(${x} ${y - 2})`}>
              <rect x="-12" y="-12" width="24" height="24" rx="5" fill="#fbbf24" />
              <text y="5" textAnchor="middle" fontSize="14" fontWeight="800" fill="#451a03">{ch}</text>
            </g>
          );
        })}
      </svg>
      <div className="mb-4 flex justify-center gap-1.5" aria-live="polite" aria-label={all ? `Собрано: ${WORD}` : "Сообщение в пути"}>
        {[...WORD].map((ch, i) => (
          <span key={i} className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 text-lg font-extrabold ${gone && gone[i] >= 3 ? "border-emerald-400 bg-emerald-400 text-emerald-950" : "border-dashed border-slate-500 text-slate-500"}`}>
            {gone && gone[i] >= 3 ? ch : i + 1}
          </span>
        ))}
      </div>
      <div className="text-center">
        <button type="button" onClick={send} className="rounded-lg bg-amber-300 px-5 py-2 text-sm font-bold text-amber-950 hover:bg-amber-200">{gone ? "Отправить ещё раз" : "Отправить «ПРИВЕТ»"}</button>
      </div>
      {all && <p className="mt-3 text-center text-sm text-slate-300">Кусочки пришли вразнобой, но у каждого есть номер, поэтому слово собралось правильно.</p>}
    </div>
  );
}

const SITES = [
  { name: "pixel.example", ip: "192.0.2.10" },
  { name: "school.example", ip: "192.0.2.25" },
  { name: "games.example", ip: "198.51.100.7" },
];

/** 1983: names instead of numbers. */
function Names() {
  const [site, setSite] = useState<number | null>(null);
  return (
    <div className={SCREEN}>
      <p className="mb-3 text-sm text-slate-300">Какой сайт ищем? Имена и номера здесь учебные.</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {SITES.map((s, i) => (
          <button key={s.name} type="button" aria-pressed={i === site} onClick={() => setSite(i)} className={`rounded-lg px-3 py-2 font-mono text-sm font-bold ${i === site ? "bg-amber-300 text-amber-950" : "bg-slate-700 hover:bg-slate-600"}`}>
            {s.name}
          </button>
        ))}
      </div>
      <div className="space-y-2 rounded-lg bg-black p-4 font-mono text-sm" aria-live="polite">
        {site === null ? <p className="text-slate-500">Жду вопрос…</p> : (
          <div key={site} className="animate-fade-in space-y-2">
            <p>Браузер: какой номер у <span className="text-amber-300">{SITES[site].name}</span>?</p>
            <p>DNS: <span className="text-emerald-400">{SITES[site].ip}</span></p>
            <p>Браузер: спасибо, открываю!</p>
          </div>
        )}
      </div>
    </div>
  );
}

const PAGES: Record<string, { title: string; body: (go: (p: string) => void) => ReactNode }> = {
  home: { title: "Моя первая страница", body: (go) => <>Привет! Я люблю <Ref go={go} to="space">космос</Ref> и <Ref go={go} to="cats">котов</Ref>.</> },
  space: { title: "Космос", body: (go) => <>На космической станции живёт робот. Говорят, там есть и <Ref go={go} to="cats">кот</Ref>. <Ref go={go} to="home">На главную</Ref></> },
  cats: { title: "Коты", body: (go) => <>Кот спит почти весь день. Наверное, ему снится <Ref go={go} to="space">космос</Ref>. <Ref go={go} to="home">На главную</Ref></> },
};
function Ref({ go, to, children }: { go: (p: string) => void; to: string; children: ReactNode }) {
  return <button type="button" onClick={() => go(to)} className="font-bold underline" style={{ color: "#1d4ed8" }}>{children}</button>;
}

/** 1991: pages joined by links. */
function FirstPages() {
  const [path, setPath] = useState(["home"]);
  const now = path[path.length - 1];
  return (
    <div className={SCREEN}>
      <div className="overflow-hidden rounded-lg">
        <div className="bg-slate-300 px-3 py-1.5 font-mono text-xs font-bold text-slate-700">{now}.html</div>
        <div key={path.length} className="min-h-[8rem] p-5" style={{ background: "#fff", color: "#0f172a", fontFamily: "Georgia, serif" }}>
          <p className="mb-2 text-2xl font-bold">{PAGES[now].title}</p>
          <p className="text-lg leading-relaxed">{PAGES[now].body((p) => setPath([...path, p]))}</p>
        </div>
      </div>
      <p className="mt-3 text-sm text-slate-300" aria-live="polite">{path.length === 1 ? "Нажми на любое подчёркнутое слово." : `Переходов по ссылкам: ${path.length - 1}. Вот почему это назвали паутиной: страницы связаны между собой.`}</p>
    </div>
  );
}

/** 1990–1994: the zones of addresses. */
function Zones() {
  const zones: [string, string][] = [
    [".su", "Появилась 19 сентября 1990 года для Советского Союза. Страны уже нет, а зона работает до сих пор."],
    [".ru", "Зона России. День её рождения — 7 апреля 1994 года, его отмечают как день рождения Рунета."],
    [".рф", "Появилась в 2010 году. В ней имена сайтов пишут русскими буквами."],
  ];
  const [z, setZ] = useState(1);
  return (
    <div className={SCREEN}>
      <div className="mb-4 flex gap-2">
        {zones.map(([name], i) => (
          <button key={name} type="button" aria-pressed={i === z} onClick={() => setZ(i)} className={`rounded-lg px-4 py-2 font-mono text-lg font-bold ${i === z ? "bg-amber-300 text-amber-950" : "bg-slate-700 hover:bg-slate-600"}`}>{name}</button>
        ))}
      </div>
      <p className="min-h-[3.5rem] text-slate-200" aria-live="polite">{zones[z][1]}</p>
    </div>
  );
}

const LIBRARY = ["Как ухаживать за котом", "Роботы в космосе", "Кот учёный и другие сказки", "Рецепт пирога", "Как построить робота", "Космос для начинающих"];

/** 1997–1998: searching. */
function Search() {
  const [q, setQ] = useState("");
  const word = q.trim().toLowerCase();
  const found = LIBRARY.filter((t) => word && t.toLowerCase().includes(word));
  return (
    <div className={SCREEN}>
      <label className="mb-2 block text-sm text-slate-300" htmlFor="net-search">Найди что-нибудь, например: кот, робот, космос</label>
      <input id="net-search" value={q} onChange={(e) => setQ(e.target.value)} maxLength={30} autoComplete="off" className="mb-4 w-full rounded-lg px-4 py-2.5 text-base outline-none focus:ring-4 focus:ring-amber-300" style={{ background: "#fff", color: "#0f172a" }} />
      <ul className="space-y-1.5" aria-live="polite">
        {LIBRARY.map((t) => (
          <li key={t} className={`rounded-lg px-3 py-1.5 text-sm transition ${found.includes(t) ? "bg-amber-300 font-bold text-amber-950" : word ? "text-slate-500" : "bg-slate-800"}`}>{t}</li>
        ))}
      </ul>
      {word && <p className="mt-3 text-sm text-slate-300">Нашлось страниц: {found.length}. Настоящий поисковик заранее читает миллиарды страниц и решает, какие показать первыми.</p>}
    </div>
  );
}

/** Today: how the data crosses an ocean. */
function Ocean() {
  const [pick, setPick] = useState<"sky" | "sea" | null>(null);
  return (
    <div className={SCREEN}>
      <p className="mb-3 font-bold">Как видео чаще всего попадает с одного континента на другой?</p>
      <div className="mb-4 flex flex-wrap gap-2">
        {([["sky", "Через спутник"], ["sea", "По кабелю на дне океана"]] as const).map(([id, title]) => (
          <button key={id} type="button" aria-pressed={pick === id} onClick={() => setPick(id)} className={`rounded-lg px-4 py-2 text-sm font-bold ${pick === id ? (id === "sea" ? "bg-emerald-400 text-emerald-950" : "bg-rose-400 text-rose-950") : "bg-slate-700 hover:bg-slate-600"}`}>{title}</button>
        ))}
      </div>
      <svg viewBox="0 0 450 150" className="w-full" aria-hidden="true">
        <rect y="60" width="450" height="90" rx="8" fill="#0c4a6e" />
        <path d="M0 150 V52 Q45 40 80 66 L96 150 Z M450 150 V52 Q405 40 370 66 L354 150 Z" fill="#4d7c0f" />
        <path id="cable" d="M60 60 C100 150 350 150 390 60" fill="none" stroke="#fbbf24" strokeWidth="4" opacity={pick === "sea" ? 1 : 0.25} />
        <g opacity={pick === "sky" ? 1 : 0.35}>
          <rect x="213" y="12" width="24" height="16" rx="3" fill="#cbd5e1" />
          <rect x="186" y="15" width="22" height="10" fill="#60a5fa" />
          <rect x="242" y="15" width="22" height="10" fill="#60a5fa" />
          <path d="M60 58 L222 28 L390 58" fill="none" stroke="#cbd5e1" strokeWidth="2" strokeDasharray="5 6" />
        </g>
        {pick === "sea" && !reduced() && (
          <circle r="6" fill="#fff">
            <animateMotion dur="1.6s" repeatCount="indefinite" path="M60 60 C100 150 350 150 390 60" />
          </circle>
        )}
      </svg>
      <p className="mt-3 min-h-[2.75rem] text-sm text-slate-300" aria-live="polite">
        {pick === "sea" ? "Верно! По дну океанов лежат длинные кабели, внутри которых бегут вспышки света. По ним идут почти все данные между континентами." : pick === "sky" ? "Спутники тоже помогают, например на кораблях и там, где нет кабелей. Но основная дорога другая. Попробуй второй ответ." : ""}
      </p>
    </div>
  );
}

type Stop = { year: string; title: string; text: ReactNode; toy: ReactNode };
const STOPS: Stop[] = [
  { year: "1969", title: "Первое сообщение", text: "Раньше компьютер занимал целую комнату, и каждый работал сам по себе. Учёные в США соединили их проводами в сеть ARPANET. Вечером 29 октября 1969 года по ней отправили первое сообщение.", toy: <FirstMessage /> },
  { year: "1971", title: "Электронная почта", text: "Инженер Рэй Томлинсон придумал, как отправить письмо на другой компьютер. Чтобы отделить имя человека от имени компьютера, он взял знак, который почти никто не использовал: @.", toy: <FirstEmail /> },
  { year: "1983", title: "Общий язык для всех сетей", text: "Сетей стало много, и они не понимали друг друга. 1 января 1983 года ARPANET перешла на общие правила — TCP/IP. По ним любое сообщение делится на кусочки, пакеты. Эти правила работают и сегодня.", toy: <Packets /> },
  { year: "1983", title: "Имена вместо чисел", text: "У каждого компьютера в сети есть номер, но запоминать числа трудно. Поэтому появилась DNS — телефонная книга интернета: ты пишешь имя сайта, а она находит номер.", toy: <Names /> },
  { year: "1990–1994", title: "Интернет приходит к нам", text: "В 1990 году в СССР заработала сеть «Релком»: она связала институты в разных городах и подключилась к другим странам. Потом у России появилась своя зона адресов.", toy: <Zones /> },
  { year: "1991", title: "Первые сайты", text: "Британский учёный Тим Бернерс-Ли работал в физическом центре ЦЕРН. Он придумал, как связать документы ссылками, и назвал это Всемирной паутиной. Страницы он писал на языке HTML. На нём пишут сайты до сих пор, и ты тоже можешь научиться.", toy: <FirstPages /> },
  { year: "1997–1998", title: "Поиск", text: "Сайтов стало так много, что нужное было не найти. Тогда появились поисковики: в сентябре 1997 года открылся Яндекс, а через год — Google.", toy: <Search /> },
  { year: "Сегодня", title: "Интернет в кармане", text: "Теперь в сети не только компьютеры, но и телефоны, часы, телевизоры и даже чайники. До телефона данные летят по радио: через Wi-Fi или сотовую вышку. А дальше — по проводам.", toy: <Ocean /> },
];

const QUIZ: { q: string; a: string[]; right: number; why: string }[] = [
  { q: "Что такое интернет?", a: ["Один очень большой компьютер", "Много сетей, соединённых между собой", "Программа в телефоне"], right: 1, why: "Интернет — это сеть из сетей: миллиарды устройств, которые умеют договариваться." },
  { q: "Какое сообщение первым дошло по сети ARPANET?", a: ["LO", "HELLO", "ПРИВЕТ"], right: 0, why: "Хотели отправить LOGIN, но после двух букв компьютер завис." },
  { q: "Зачем сообщение делят на пакеты?", a: ["Чтобы его никто не прочитал", "Чтобы кусочки могли идти разными дорогами", "Чтобы оно стало красивее"], right: 1, why: "Если одна дорога занята или сломана, пакеты пойдут по другой." },
  { q: "Что делает DNS?", a: ["Рисует картинки на сайте", "Ускоряет компьютер", "Находит номер компьютера по имени сайта"], right: 2, why: "DNS работает как телефонная книга." },
  { q: "На каком языке написаны веб-страницы?", a: ["HTML", "DNS", "Wi-Fi"], right: 0, why: "HTML придумал Тим Бернерс-Ли вместе с первыми сайтами." },
  { q: "Незнакомец в сети просит твой адрес и номер телефона. Что делать?", a: ["Написать, если он вежливый", "Не отвечать и рассказать взрослым", "Отправить только адрес"], right: 1, why: "Адрес, телефон и пароли незнакомцам не сообщают. Если сомневаешься, позови взрослого." },
];

function Quiz({ onDone }: { onDone: (right: number) => void }) {
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const q = QUIZ[i];
  if (!q)
    return (
      <div className="animate-fade-in py-4 text-center" role="status">
        <div className="pixel-bot quest-bot mx-auto mb-4 h-32" data-mood={right >= 5 ? "love" : "happy"}><PixelFigure /></div>
        <h2 className="mb-2 text-2xl font-extrabold text-slate-800">Верных ответов: {right} из {QUIZ.length}</h2>
        <p className="mx-auto mb-5 max-w-md text-slate-600">{right === QUIZ.length ? "Ты знаешь про интернет больше многих взрослых." : right >= 4 ? "Хороший результат! Можно вернуться к остановкам и узнать остальное." : "Пройди остановки ещё раз и попробуй снова."}</p>
        <div className="flex flex-wrap justify-center gap-3">
          <button type="button" className={SECOND} onClick={() => { setI(0); setRight(0); setPick(null); }}>Ответить ещё раз</button>
          <Link to="/typing" className={MAIN}>К тренажёру «Быстрые пальцы»</Link>
        </div>
      </div>
    );
  return (
    <div>
      <p className="mb-1 text-sm font-bold text-slate-500">Вопрос {i + 1} из {QUIZ.length}</p>
      <h2 className="mb-4 text-xl font-extrabold text-slate-800">{q.q}</h2>
      <div className="space-y-2.5">
        {q.a.map((a, k) => {
          const shown = pick !== null && (k === q.right || k === pick);
          return (
            <button
              key={a}
              type="button"
              disabled={pick !== null}
              onClick={() => { setPick(k); if (k === q.right) setRight(right + 1); }}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left font-bold ${shown ? (k === q.right ? "border-emerald-400 bg-emerald-50 text-emerald-800" : "border-rose-300 bg-rose-50 text-rose-700") : "border-slate-200 bg-white text-slate-700 enabled:hover:border-[#c4b5fd]"}`}
            >
              {a}
              {shown && (k === q.right ? <Check className="h-5 w-5 shrink-0" strokeWidth={2.5} /> : <X className="h-5 w-5 shrink-0" strokeWidth={2.5} />)}
            </button>
          );
        })}
      </div>
      {pick !== null && (
        <div className="mt-4 flex animate-fade-in flex-wrap items-center justify-between gap-3" aria-live="polite">
          <p className="min-w-[14rem] flex-1 text-slate-600">{q.why}</p>
          <button type="button" className={MAIN} onClick={() => { if (i + 1 === QUIZ.length) onDone(right); setI(i + 1); setPick(null); }}>{i + 1 === QUIZ.length ? "Результат" : "Дальше"}</button>
        </div>
      )}
    </div>
  );
}

export function InternetPage() {
  // STOPS.length — the quiz
  const [at, setAt] = useState(() => (readNumbers(ZERO_KEY).internet ?? 0) >= STOPS.length ? 0 : (readNumbers(ZERO_KEY).internet ?? 0));
  const [seen, setSeen] = useState(() => readNumbers(ZERO_KEY).internet ?? 0);
  const top = useRef<HTMLDivElement>(null);
  const stop = STOPS[at];
  function go(n: number) {
    setAt(n);
    setSeen(keepBest(ZERO_KEY, { internet: n }).internet);
    top.current?.scrollIntoView({ block: "start", behavior: reduced() ? "auto" : "smooth" });
  }
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-2 text-3xl font-extrabold text-slate-800 sm:text-4xl">Как появился интернет</h1>
      <p className="mb-5 max-w-2xl text-slate-600">Интернет — это огромная сеть, которая соединяет миллиарды устройств. Проедем по его истории: на каждой остановке можно что-нибудь попробовать.</p>
      <div ref={top} className="scroll-mt-24" />
      <nav aria-label="Остановки" className="mb-5 flex gap-1.5 overflow-x-auto pb-2">
        {[...STOPS.map((s) => s.year), "Проверь себя"].map((y, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-current={i === at ? "step" : undefined}
            aria-label={STOPS[i] ? `${y}: ${STOPS[i].title}` : y}
            className={`shrink-0 whitespace-nowrap rounded-lg border-b-4 px-3 py-2 text-sm font-bold ${i === at ? "border-[#3b0fa0] bg-[#4d16c9] text-white" : i <= seen ? "border-emerald-400 bg-white text-slate-700" : "border-slate-200 bg-white text-slate-500 hover:text-[#4d16c9]"}`}
          >
            {y}
          </button>
        ))}
      </nav>
      <section key={at} className="animate-fade-in rounded-2xl border border-[#e6e7ee] bg-white p-5 shadow-sm sm:p-8 dark:border-slate-800">
        {stop ? (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <div>
              <p className="mb-1 text-4xl font-extrabold text-[#4d16c9] dark:text-violet-300">{stop.year}</p>
              <h2 className="mb-3 text-2xl font-extrabold text-slate-800">{stop.title}</h2>
              <p className="text-lg leading-relaxed text-slate-600">{stop.text}</p>
            </div>
            {stop.toy}
          </div>
        ) : (
          <Quiz onDone={(right) => keepBest(ZERO_KEY, { "internet-quiz": right })} />
        )}
      </section>
      <div className="mt-5 flex justify-between gap-3">
        <button type="button" className={SECOND} disabled={at === 0} onClick={() => go(at - 1)}><ArrowLeft className="h-4 w-4" strokeWidth={2} />Назад</button>
        {stop && <button type="button" className={MAIN} onClick={() => go(at + 1)}>{at + 1 === STOPS.length ? "Проверить себя" : "Дальше"}<ArrowRight className="h-4 w-4" strokeWidth={2} /></button>}
      </div>
    </div>
  );
}
