-- Обновление: ступень обучения и доступ к курсам, который открывает педагог.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Сначала должен быть запущен update-2026-11-30-approval.sql.
--
-- • Ступень: 1 — Тайна станции, Остров загадок, Клавиатура Пикселя;
--            2 — Веб-разработка (1 и 2 курс), Python;
--            3 — Программирование на SQL.
--   Новый ученик выбирает ступень при регистрации — ему сразу открываются курсы этой ступени.
--   Кто уже зарегистрирован — выберет ступень при следующем входе, и курсы ступени откроются так же.
-- • Доступ к курсам: остальные курсы закрыты; педагог может открыть или закрыть любой курс в кабинете.
--   Прогресс не трогается: закрытый курс просто не открывается, всё пройденное остаётся на месте.
-- • Если этот файл уже запускали раньше, его можно запустить ещё раз — он обновит функции.

do $$
begin
  if to_regprocedure('public.admin_approve(text, text)') is null then
    raise exception 'Сначала запустите update-2026-11-30-approval.sql';
  end if;
end;
$$;

alter table public.progress add column if not exists stage smallint;
alter table public.progress add column if not exists courses text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'progress_stage_check') then
    alter table public.progress add constraint progress_stage_check check (stage between 1 and 3);
  end if;
end;
$$;

-- Все курсы, которые педагог может открыть.
create or replace function public.course_ids()
returns text[]
language sql
immutable
as $$
  select array['quest', 'logic', 'keys', 'web1', 'web2', 'python', 'sql']::text[];
$$;

-- Курсы одной ступени.
create or replace function public.stage_courses(p_stage smallint)
returns text[]
language sql
immutable
as $$
  select case p_stage
    when 1 then array['quest', 'logic', 'keys']
    when 2 then array['web1', 'web2', 'python']
    when 3 then array['sql']
    else '{}'
  end::text[];
$$;

-- Регистрация: плюс ступень, курсы ступени открываются сразу. Вызов без ступени тоже работает (ученик выберет её при входе).
drop function if exists public.create_participant(text, text, jsonb, uuid);
drop function if exists public.create_participant(text, text, jsonb, uuid, smallint);

create or replace function public.create_participant(p_name text, p_surname3 text, p_data jsonb, p_teacher uuid, p_stage smallint default null)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  positions constant int[] := array[0, 1, 2, 3, 4, 5, 10, 11];
  v_name text := initcap(btrim(p_name));
  v_surname text := initcap(btrim(p_surname3));
  v_bytes bytea;
  v_code text;
  i int;
begin
  if (select count(*) from progress where created_at > now() - interval '1 hour') >= 60 then
    raise exception 'too many new accounts, try later';
  end if;
  if v_name is null or v_name !~ '^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё -]{0,29}$' then
    raise exception 'invalid name';
  end if;
  if v_surname is null or v_surname !~ '^[A-Za-zА-Яа-яЁё]{3}$' then
    raise exception 'invalid surname';
  end if;
  if p_teacher is null or not exists (select 1 from admins where id = p_teacher) then
    raise exception 'unknown teacher';
  end if;
  if p_stage is not null and p_stage not between 1 and 3 then
    raise exception 'invalid stage';
  end if;
  if jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 200000 then
    raise exception 'invalid data';
  end if;

  loop
    v_bytes := uuid_send(gen_random_uuid());
    v_code := '';
    foreach i in array positions loop
      v_code := v_code || substr(alphabet, 1 + get_byte(v_bytes, i) % 32, 1);
    end loop;
    begin
      insert into progress (code, data, name, surname3, teacher_id, approved, stage, courses)
      values (v_code, p_data, v_name, v_surname, p_teacher, false, p_stage, stage_courses(p_stage));
      return v_code;
    exception when unique_violation then
      -- такой код уже есть — придумываем другой
    end;
  end loop;
end;
$$;

-- Ученик, который зарегистрировался раньше, сам называет свою ступень — один раз.
-- Курсы ступени открываются (то, что педагог уже открыл, остаётся). Дальше ступень меняет только педагог.
create or replace function public.set_stage(p_code text, p_stage smallint)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform guard_check();
  if p_stage is null or p_stage not between 1 and 3 then
    raise exception 'invalid stage';
  end if;
  update progress
  set stage = p_stage,
      courses = (select coalesce(array_agg(c order by array_position(course_ids(), c)), '{}')
                 from (select distinct unnest(courses || stage_courses(p_stage)) as c) x)
  where code = p_code and stage is null;
  if found then
    return true;
  end if;
  if not exists (select 1 from progress where code = p_code) then
    perform guard_miss();
  end if;
  return false;
end;
$$;

-- Педагог меняет ступень ученика и открытые ему курсы.
create or replace function public.admin_set_access(p_admin text, p_code text, p_stage smallint, p_courses text[])
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin text;
  v_courses text[];
begin
  select name into v_admin from admins where code = p_admin;
  if v_admin is null then
    perform pg_sleep(1);
    raise exception 'not admin';
  end if;
  if p_stage is not null and p_stage not between 1 and 3 then
    raise exception 'invalid stage';
  end if;
  -- только известные курсы, без повторов, в постоянном порядке
  select coalesce(array_agg(c order by array_position(course_ids(), c)), '{}') into v_courses
  from (select distinct unnest(coalesce(p_courses, '{}')) as c) x
  where c = any(course_ids());
  update progress set stage = p_stage, courses = v_courses where code = p_code;
  return found;
end;
$$;

-- Вход: плюс ступень и открытые курсы.
create or replace function public.load_progress(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v jsonb;
begin
  perform guard_check();
  select jsonb_build_object(
    'data', p.data, 'name', p.name, 'surname3', p.surname3, 'approved', p.approved,
    'teacher', (select teacher_first_name(a.name) from admins a where a.id = p.teacher_id),
    'stage', p.stage, 'courses', to_jsonb(p.courses)
  ) into v
  from progress p where p.code = p_code;
  if v is null then
    perform guard_miss();
  end if;
  return v;
end;
$$;

-- Сводка педагога: плюс ступень и курсы.
create or replace function public.admin_overview(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin admins;
begin
  select * into v_admin from admins where code = p_code;
  if v_admin.id is null then
    perform pg_sleep(1);
    raise exception 'not admin';
  end if;
  return jsonb_build_object(
    'admin', v_admin.name,
    'admin_id', v_admin.id,
    'teachers', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'name', teacher_first_name(name)) order by teacher_first_name(name)) from admins), '[]'::jsonb),
    'resets', coalesce((select jsonb_object_agg(key, reset_at) from mistake_resets), '{}'::jsonb),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'code', p.code, 'name', p.name, 'surname3', p.surname3,
        'created_at', p.created_at, 'updated_at', p.updated_at, 'data', p.data, 'marks', p.marks,
        'teacher_id', p.teacher_id, 'approved', p.approved,
        'stage', p.stage, 'courses', to_jsonb(p.courses),
        'requests', coalesce((
          select jsonb_agg(jsonb_build_object(
            'id', q.id, 'teacher', teacher_first_name(q.teacher), 'fields', to_jsonb(q.fields), 'question', q.question,
            'answer', q.answer, 'created_at', q.created_at, 'answered_at', q.answered_at
          ) order by q.created_at desc)
          from requests q where q.code = p.code
        ), '[]'::jsonb)
      ) order by p.updated_at desc)
      from progress p
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.course_ids() from public, anon, authenticated;
revoke all on function public.stage_courses(smallint) from public, anon, authenticated;
revoke all on function public.create_participant(text, text, jsonb, uuid, smallint) from public, anon, authenticated;
revoke all on function public.set_stage(text, smallint) from public, anon, authenticated;
revoke all on function public.admin_set_access(text, text, smallint, text[]) from public, anon, authenticated;
revoke all on function public.load_progress(text) from public, anon, authenticated;
revoke all on function public.admin_overview(text) from public, anon, authenticated;
grant execute on function public.create_participant(text, text, jsonb, uuid, smallint) to anon;
grant execute on function public.set_stage(text, smallint) to anon;
grant execute on function public.admin_set_access(text, text, smallint, text[]) to anon;
grant execute on function public.load_progress(text) to anon;
grant execute on function public.admin_overview(text) to anon;

notify pgrst, 'reload schema';

select count(*) as "Всего учеников",
       count(*) filter (where stage is null) as "Ещё не выбрали ступень",
       count(*) filter (where cardinality(courses) > 0) as "С открытыми курсами"
from public.progress;
