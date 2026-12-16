-- Обновление: новый курс «Искра: почини робота» (электричество) в 1 ступени.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Сначала должен быть запущен update-2026-12-16-courses.sql.
-- Если update-2026-12-16-js-course.sql ещё не запускали, отдельно он не нужен: курс JavaScript этот файл тоже добавляет.
--
-- • Кто выберет 1 ступень с этого момента, получит и новый курс.
-- • Тем, у кого сейчас открыты все прежние курсы 1 ступени, новый курс откроется сам.
--   Если педагог уже что-то закрыл ученику, его выбор не меняется: новый курс можно открыть в кабинете.
-- • Прогресс не трогается.

do $$
begin
  if to_regprocedure('public.stage_courses(smallint)') is null then
    raise exception 'Сначала запустите update-2026-12-16-courses.sql';
  end if;
  -- только при первом запуске: иначе повторный открыл бы курс тем, кому педагог его закрыл
  if not ('js' = any(public.course_ids())) then
    update public.progress
    set courses = array_append(courses, 'js')
    where stage = 2 and courses @> array['web1', 'web2', 'python'] and not ('js' = any(courses));
  end if;
  if not ('spark' = any(public.course_ids())) then
    update public.progress
    set courses = array_append(courses, 'spark')
    where stage = 1 and courses @> array['quest', 'logic', 'keys'] and not ('spark' = any(courses));
  end if;
end;
$$;

-- Все курсы, которые педагог может открыть.
create or replace function public.course_ids()
returns text[]
language sql
immutable
as $$
  select array['quest', 'logic', 'keys', 'spark', 'web1', 'web2', 'python', 'js', 'sql']::text[];
$$;

-- Курсы одной ступени.
create or replace function public.stage_courses(p_stage smallint)
returns text[]
language sql
immutable
as $$
  select case p_stage
    when 1 then array['quest', 'logic', 'keys', 'spark']
    when 2 then array['web1', 'web2', 'python', 'js']
    when 3 then array['sql']
    else '{}'
  end::text[];
$$;

revoke all on function public.course_ids() from public, anon, authenticated;
revoke all on function public.stage_courses(smallint) from public, anon, authenticated;

notify pgrst, 'reload schema';

select count(*) as "Всего учеников",
       count(*) filter (where stage = 1) as "На 1 ступени",
       count(*) filter (where 'spark' = any(courses)) as "Открыт новый курс «Искра»"
from public.progress;
