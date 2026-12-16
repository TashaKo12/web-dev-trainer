-- Обновление: новый курс «JavaScript: синтаксис» во 2 ступени.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Сначала должен быть запущен update-2026-12-16-courses.sql.
-- НЕ запускайте этот файл после update-2026-12-16-spark-course.sql: тот уже включает всё отсюда.
--
-- • Кто выберет 2 ступень с этого момента, получит и новый курс.
-- • Тем, у кого сейчас открыты все прежние курсы 2 ступени, новый курс откроется сам.
--   Если педагог уже что-то закрыл ученику, его выбор не меняется: новый курс можно открыть в кабинете.
-- • Прогресс не трогается.

do $$
declare
  v_first_time boolean;
begin
  if to_regprocedure('public.stage_courses(smallint)') is null then
    raise exception 'Сначала запустите update-2026-12-16-courses.sql';
  end if;
  if 'spark' = any(public.course_ids()) then
    raise exception 'Этот файл уже не нужен: курс JavaScript добавлен файлом update-2026-12-16-spark-course.sql';
  end if;
  -- только при первом запуске: иначе повторный открыл бы курс тем, кому педагог его закрыл
  v_first_time := not ('js' = any(public.course_ids()));
  if v_first_time then
    update public.progress
    set courses = array_append(courses, 'js')
    where stage = 2 and courses @> array['web1', 'web2', 'python'] and not ('js' = any(courses));
  end if;
end;
$$;

-- Все курсы, которые педагог может открыть.
create or replace function public.course_ids()
returns text[]
language sql
immutable
as $$
  select array['quest', 'logic', 'keys', 'web1', 'web2', 'python', 'js', 'sql']::text[];
$$;

-- Курсы одной ступени.
create or replace function public.stage_courses(p_stage smallint)
returns text[]
language sql
immutable
as $$
  select case p_stage
    when 1 then array['quest', 'logic', 'keys']
    when 2 then array['web1', 'web2', 'python', 'js']
    when 3 then array['sql']
    else '{}'
  end::text[];
$$;

revoke all on function public.course_ids() from public, anon, authenticated;
revoke all on function public.stage_courses(smallint) from public, anon, authenticated;

notify pgrst, 'reload schema';

select count(*) as "Всего учеников",
       count(*) filter (where stage = 2) as "На 2 ступени",
       count(*) filter (where 'js' = any(courses)) as "Открыт новый курс JavaScript"
from public.progress;
