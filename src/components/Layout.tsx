import { useEffect, useLayoutEffect } from "react";
import { TeacherRequestDialog } from "./TeacherRequestDialog";
import { trainers } from "../trainers/registry";
import { setTimeTopic } from "../lib/timeTracker";
import { Link, Outlet, useLocation } from "react-router-dom";
import { ArrowLeft, Blocks, Layers, UserRound, type LucideIcon } from "lucide-react";
import { AnimatedBackground } from "./AnimatedBackground";
import { PointsBadge } from "./PointsBadge";
import { AccountButton } from "./AccountButton";
import { ApprovalGate, SignInGate } from "./SignInGate";
import { CourseClosedGate, StageDialog } from "./StageDialog";
import { gameTimeOfPath } from "../lib/gameReports";
import { courseOfPath, isFree } from "../lib/courses";
import { HUB_URL } from "../lib/cloudConfig";
import { PixelBuddy } from "./PixelBuddy";
import { GameToast } from "./GameToast";
import { NewVersionNote } from "./NewVersionNote";
import { formatCode, getAdminSession, useAccount, useCourseOpen } from "../lib/cloud";
import { ThemeToggle } from "./ThemeToggle";

/** The narrow menu on the left (from tablets up): all courses and the student's progress. */
const RAIL: { to: string; label: string; icon: LucideIcon; match: (p: string) => boolean }[] = [
  // all the courses live on the course page: "/" here is only the web course
  { to: HUB_URL, label: "Все курсы", icon: Layers, match: () => false },
  { to: "/profile", label: "Мой прогресс", icon: UserRound, match: (p) => p.startsWith("/profile") },
];

const BACK_LINK =
  "whitespace-nowrap rounded-full border-2 border-slate-200 bg-white px-3 py-1.5 text-sm font-bold text-slate-600 hover:border-indigo-200 hover:text-indigo-600 sm:px-4 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-400";

function SideRail({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Разделы" className="fixed inset-y-0 left-0 z-30 hidden w-[4.25rem] flex-col items-center justify-center gap-3 border-r border-[#e6e7ee] bg-white md:flex dark:border-slate-800 dark:bg-slate-950">
      {RAIL.map(({ to, label, icon: Icon, match }) => {
        const on = match(pathname);
        const cls = `flex h-12 w-12 items-center justify-center rounded-xl transition ${
          on ? "bg-[#ece6fd] text-[#4d16c9] dark:bg-violet-500/20 dark:text-violet-300" : "text-slate-400 hover:bg-slate-100 hover:text-[#4d16c9] dark:hover:bg-slate-800"
        }`;
        return to === HUB_URL ? (
          <a key={to} href={to} title={label} aria-label={label} className={cls}>
            <Icon className="h-6 w-6" strokeWidth={2} />
          </a>
        ) : (
          <Link key={to} to={to} title={label} aria-label={label} aria-current={on ? "page" : undefined} className={cls}>
            <Icon className="h-6 w-6" strokeWidth={2} />
          </Link>
        );
      })}
    </nav>
  );
}

/** The way out of an open task: in the corner on a wide screen, above the task on a phone. */
function BackArrow({ to, label }: { to: string; label: string }) {
  const cls =
    "relative z-20 ml-4 mt-3 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-200 bg-white text-slate-600 hover:border-indigo-200 hover:text-indigo-600 md:fixed md:left-3 md:top-2 md:m-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-indigo-400";
  const icon = <ArrowLeft className="h-5 w-5" strokeWidth={2.4} />;
  return to === HUB_URL ? (
    <a href={to} title={label} aria-label={label} className={cls}>
      {icon}
    </a>
  ) : (
    <Link to={to} title={label} aria-label={label} className={cls}>
      {icon}
    </Link>
  );
}

export function Layout() {
  const { pathname } = useLocation();
  const account = useAccount();
  // trainers open only for signed-in students (or the teacher); the teacher dashboard checks its own code
  // …except «0 ступень», which is for everybody
  const free = isFree(pathname);
  const locked = !free && !account && !getAdminSession() && pathname !== "/admin";
  // a new account opens the trainers once a teacher approves it
  const waiting = !free && !!account && account.pending !== null && !getAdminSession() && pathname !== "/admin";
  // a course opens once the teacher opens it to the student (no list yet — the server is not updated: all open)
  const course = courseOfPath(pathname);
  const courseOpen = useCourseOpen();
  const closed = !waiting && !courseOpen(course);
  useEffect(() => {
    setTimeTopic(locked || waiting || closed ? null : (trainers.find((t) => t.path === pathname)?.id ?? gameTimeOfPath(pathname)));
  }, [pathname, locked, waiting, closed]);
  const quest = pathname.match(/^\/quest\/(\d+)(\/\d+)?$/);
  // a level of the logic or keyboard game: "/logic/2", "/keys/5"
  const game = pathname.match(/^\/(logic|keys|beacon|mine|port|spark|studio)\/[\w-]+$/);
  // "/beacon/2" is a deck with its levels, "/beacon/2-1" — a level
  const stationDeck = /^\/(beacon|mine|port|spark)\/(\d+|guide)$/.test(pathname);
  // a level is played on one screen: no footer under it, so the page does not scroll
  const level = !!quest?.[2] || (!!game && game[1] !== "studio" && !stationDeck);
  // an open task (a level, a topic, a project): only the task and an arrow back are on the screen
  const focus =
    !locked && !waiting && !closed &&
    (level || trainers.some((t) => t.path === pathname) || /^\/((python|js|sql|typing|studio)\/.+|hello|internet)$/.test(pathname));
  // before the children measure themselves: the root size depends on it
  useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-level", level);
    window.dispatchEvent(new Event("resize"));
  }, [level, focus]);
  const back =
    pathname === "/" || pathname === "" || pathname === "/python" || pathname === "/js" || pathname === "/sql"
      ? null
      : pathname.startsWith("/python/")
        ? { to: "/python", label: "Темы Python" }
        : pathname.startsWith("/js/")
          ? { to: "/js", label: "Темы JavaScript" }
        : pathname.startsWith("/sql/")
          ? { to: "/sql", label: "Темы SQL" }
        : quest
          ? quest[2]
            ? { to: `/quest/${quest[1]}`, label: "Уровни отсека" }
            : { to: "/quest", label: "Карта станции" }
          : /^\/typing\/./.test(pathname)
            ? { to: "/typing", label: "Все уровни" }
          : game
            ? game[1] === "logic"
              ? { to: "/logic", label: "Карта острова" }
              : /^(beacon|mine|port|spark)$/.test(game[1])
                ? stationDeck
                  ? { to: `/${game[1]}`, label: game[1] === "spark" ? "Чертежи Болтика" : "Карта станции" }
                  : { to: pathname.replace(/-\d+$/, ""), label: "Все уровни" }
                : game[1] === "studio"
                  ? { to: "/studio", label: "Мои игры" }
                : { to: "/keys", label: "Все уровни" }
            : /^\/(beacon|mine|port)$/.test(pathname)
              ? { to: "/quest", label: "Все станции" }
              : course === "web1" || course === "web2"
                ? { to: "/", label: "Темы курса" }
                : { to: HUB_URL, label: "Все курсы" };

  return (
    <div className={`min-h-screen text-slate-800 dark:text-slate-100 ${focus ? "" : "md:pl-[4.25rem]"}`}>
      <AnimatedBackground />
      <NewVersionNote />
      {focus ? <BackArrow {...(back ?? { to: "/", label: "Назад" })} /> : <SideRail pathname={pathname} />}
      <header hidden={focus} className="sticky top-0 z-20 border-b border-[#e6e7ee] bg-white dark:border-slate-800/80 dark:bg-slate-950/90 dark:backdrop-blur-md">
        <div className={`flex items-center justify-between gap-3 px-5 sm:px-7 ${level ? "py-3 low:py-1" : "py-3"}`}>
          <a href={HUB_URL} className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#5b2ee0] text-[#5b2ee0] dark:border-violet-400 dark:text-violet-300">
              <Blocks className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <span className="hidden leading-none min-[440px]:block">
              <span className="block text-lg font-extrabold uppercase tracking-wide text-[#4d16c9] dark:text-violet-300">Тренажёры</span>
              <span className="block text-[0.625rem] font-semibold text-[#7c5cf0] dark:text-violet-400">программирование для детей</span>
            </span>
          </a>
          <div className="flex items-center gap-2 sm:gap-3">
            {back &&
              // the course page is another site on the same address: a router link would not leave this one
              (back.to === HUB_URL ? (
                <a href={back.to} aria-label={back.label} className={BACK_LINK}>
                  ←<span className="hidden sm:inline"> {back.label}</span>
                </a>
              ) : (
                <Link to={back.to} aria-label={back.label} className={BACK_LINK}>
                  ←<span className="hidden sm:inline"> {back.label}</span>
                </Link>
              ))}
            {/* points are shown only to a signed-in student or the teacher */}
            {(account || getAdminSession()) && <PointsBadge />}
            <AccountButton />
            <ThemeToggle />
          </div>
        </div>
      </header>
      {/* game levels need room for a big map or the keyboard */}
      <main className={`animate-fade-in relative z-[15] mx-auto px-5 ${level ? "py-4 low:py-2" : "py-6 sm:py-7"} ${focus ? "max-md:pt-2 md:!pl-16" : ""} ${pathname.startsWith("/studio/") ? "max-w-none sm:px-4" : quest?.[2] || game ? "max-w-7xl" : "max-w-6xl"}`}>
        {locked ? <SignInGate /> : waiting ? <ApprovalGate teacher={account!.pending} /> : closed ? <CourseClosedGate course={course!} open={account!.courses ?? []} /> : <Outlet />}
      </main>
      <footer hidden={level || focus} className="mx-auto max-w-6xl px-5 py-10 text-center text-sm text-slate-500 dark:text-slate-600">
        <p>Сделано для тех, кто делает первые шаги в программировании</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-600">Автор проекта — Татьяна Кондратюк</p>
        {account ? (
          <p className="mt-3 text-xs">
            Прогресс сохраняется в аккаунте {account.owner ? `${account.owner.name} ${account.owner.surname3}. ` : ""}
            <span className="font-mono font-bold tracking-widest">{formatCode(account.code)}</span>
          </p>
        ) : null}
      </footer>
      {!locked && !closed && trainers.some((t) => t.path === pathname) && <PixelBuddy key={pathname} />}
      <TeacherRequestDialog />
      <StageDialog />
      {account && <GameToast />}
    </div>
  );
}
