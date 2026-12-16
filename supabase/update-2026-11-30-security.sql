-- Обновление: защита от подбора кодов и проверка закрытости базы.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Прогресс учеников этот файл не меняет. Сначала должен быть запущен update-2026-11-30-teacher-requests.sql.
--
-- Что было проверено снаружи (публичным ключом сайта):
--   • таблицы progress, admins, requests, mistake_resets закрыты — прочитать их напрямую нельзя;
--   • служебные функции (подсчёт очков, копии прогресса и т. п.) с сайта не вызываются;
--   • GraphQL выключен, файлового хранилища нет, секретных ключей в репозиториях нет.
-- Слабое место: неверный код ученика база отвечала мгновенно и без ограничений, поэтому коды можно было
-- перебирать программой. Этот файл:
--   1) считает неверные коды ученика с каждого адреса: после 60 ошибок за 10 минут этот адрес
--      10 минут не может открыть ни один аккаунт (ученики с верным кодом на других адресах ничего не замечают);
--      адреса хранятся не открыто, а в виде отпечатка, и стираются через сутки;
--   2) ещё раз закрывает все таблицы и оставляет сайту только нужные функции — и сейчас, и для будущих;
--   3) у всех функций с правами владельца фиксирует безопасный путь поиска;
--   4) в конце показывает отчёт о защите.

do $$
begin
  if to_regclass('public.requests') is null then
    raise exception 'Сначала запустите update-2026-11-30-teacher-requests.sql';
  end if;
end;
$$;

-- ───────── 1. Защита от подбора кодов ─────────

create table if not exists public.guard_misses (
  ip text not null,
  at timestamptz not null default now()
);
create index if not exists guard_misses_ip_at_idx on public.guard_misses (ip, at);
alter table public.guard_misses enable row level security;

-- Отпечаток адреса, с которого пришёл запрос. Если адреса нет — общий счётчик на весь сайт (с большим лимитом).
create or replace function public.guard_ip()
returns text
language plpgsql
stable
set search_path = public, pg_temp
as $$
declare
  h json;
  v text;
begin
  begin
    h := nullif(current_setting('request.headers', true), '')::json;
  exception when others then
    h := null;
  end;
  v := coalesce(nullif(h ->> 'cf-connecting-ip', ''), nullif(btrim(split_part(h ->> 'x-forwarded-for', ',', 1)), ''), nullif(h ->> 'x-real-ip', ''));
  if v is null then
    return 'unknown';
  end if;
  return md5('wdt-guard:' || v);
end;
$$;

-- Ошибка, если с этого адреса недавно было слишком много неверных кодов.
create or replace function public.guard_check()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_ip text := guard_ip();
  v_limit int := case when v_ip = 'unknown' then 600 else 60 end;
begin
  if (select count(*) from guard_misses where ip = v_ip and at > now() - interval '10 minutes') >= v_limit then
    raise exception 'too many attempts, wait 10 minutes';
  end if;
end;
$$;

-- Запомнить неверный код с этого адреса; старые записи стираются.
create or replace function public.guard_miss()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into guard_misses (ip) values (guard_ip());
  if random() < 0.02 then
    delete from guard_misses where at < now() - interval '1 day';
  end if;
end;
$$;

-- Функции, которые принимают код ученика, теперь проверяют адрес и считают ошибки.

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
  select jsonb_build_object('data', data, 'name', name, 'surname3', surname3) into v
  from progress where code = p_code;
  if v is null then
    perform guard_miss();
  end if;
  return v;
end;
$$;

create or replace function public.save_progress(p_code text, p_data jsonb)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform guard_check();
  if jsonb_typeof(p_data) <> 'object' or pg_column_size(p_data) > 200000 then
    raise exception 'invalid data';
  end if;
  update progress set data = p_data, updated_at = now() where code = p_code;
  if not found then
    perform guard_miss();
    return false;
  end if;
  return true;
end;
$$;

create or replace function public.load_marks(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v jsonb;
begin
  perform guard_check();
  if not exists (select 1 from progress where code = p_code) then
    perform guard_miss();
    return null;
  end if;
  select marks into v from progress where code = p_code;
  return v;
end;
$$;

create or replace function public.set_teacher(p_code text, p_teacher uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform guard_check();
  if p_teacher is not null and not exists (select 1 from admins where id = p_teacher) then
    raise exception 'unknown teacher';
  end if;
  update progress set teacher_id = p_teacher where code = p_code;
  if not found then
    perform guard_miss();
    return false;
  end if;
  return true;
end;
$$;

-- Рейтинг: тот же, что раньше, но код (для отметки «это я») тоже проверяется.
create or replace function public.leaderboard_rows(p_code text, p_season text)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  with params as (
    select coalesce(p_season, season_key(now())) as season
  ),
  scored as (
    select name, surname3, created_at,
           case when params.season = 'all' then progress_points(data)
                else progress_season_points(data, params.season, updated_at) end as points,
           case when params.season = 'all' then progress_solved(data)
                else progress_season_solved(data, params.season) end as solved,
           (p_code is not null and code = p_code) as me,
           params.season
    from progress, params
    where name is not null
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'name', r.name, 'surname3', left(r.surname3, 1), 'points', r.points, 'solved', r.solved, 'me', r.me
  ) order by r.points desc, r.solved desc, r.created_at), '[]'::jsonb)
  from (
    select * from scored
    where season = 'all' or points > 0 or solved > 0
    order by points desc, solved desc, created_at
    limit 50
  ) r;
$$;

create or replace function public.leaderboard(p_code text default null, p_season text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_code is not null then
    perform guard_check();
    if not exists (select 1 from progress where code = p_code) then
      perform guard_miss();
      p_code := null;
    end if;
  end if;
  return leaderboard_rows(p_code, p_season);
end;
$$;

-- ───────── 2. Таблицы закрыты, сайту — только нужные функции ─────────

do $$
declare
  t text;
begin
  for t in select c.oid::regclass::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm') loop
    execute format('revoke all on %s from public, anon, authenticated', t);
  end loop;
  for t in select c.oid::regclass::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind in ('r', 'p') loop
    execute format('alter table %s enable row level security', t);
  end loop;
end;
$$;
alter default privileges in schema public revoke all on tables from public, anon, authenticated;
alter default privileges in schema public revoke all on sequences from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
revoke create on schema public from public, anon, authenticated;

do $$
declare
  f regprocedure;
  allowed text[] := array[
    'public.create_participant(text, text, jsonb)',
    'public.create_participant(text, text, jsonb, uuid)',
    'public.admin_approve(text, text)',
    'public.create_participant(text, text, jsonb, uuid, smallint)',
    'public.set_stage(text, smallint)',
    'public.admin_set_access(text, text, smallint, text[])',
    'public.save_progress(text, jsonb)',
    'public.load_progress(text)',
    'public.load_marks(text)',
    'public.leaderboard(text, text)',
    'public.list_teachers(text)',
    'public.set_teacher(text, uuid)',
    'public.my_requests(text)',
    'public.answer_request(text, uuid, text, text, uuid, text)',
    'public.admin_overview(text)',
    'public.admin_rename_participant(text, text, text, text)',
    'public.admin_delete_participant(text, text)',
    'public.admin_mark(text, text, text[])',
    'public.admin_reset_mistakes(text, text)',
    'public.admin_request(text, text, text[], text)',
    'public.admin_delete_request(text, uuid)'
  ];
  a text;
begin
  -- закрыть всё своё (функции расширений не трогаем)
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public'
             and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  -- открыть сайту только нужное
  foreach a in array allowed loop
    if to_regprocedure(a) is not null then
      execute format('grant execute on function %s to anon', to_regprocedure(a));
    end if;
  end loop;
end;
$$;

-- ───────── 3. Безопасный путь поиска у функций с правами владельца ─────────

do $$
declare
  f regprocedure;
begin
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef
             and not exists (select 1 from pg_depend d where d.classid = 'pg_proc'::regclass and d.objid = p.oid and d.deptype = 'e') loop
    execute format('alter function %s set search_path = public, pg_temp', f);
  end loop;
end;
$$;

notify pgrst, 'reload schema';

-- ───────── 4. Отчёт ─────────

select 'Защита от подбора кодов' as "Проверка", 'включена' as "Результат"
union all
select 'Таблицы, открытые посетителям сайта',
       coalesce(nullif(string_agg(distinct table_name, ', '), ''), 'нет — всё закрыто')
from information_schema.role_table_grants
where table_schema = 'public' and grantee in ('anon', 'authenticated', 'PUBLIC')
union all
select 'Таблицы без защиты строк (RLS)',
       coalesce(nullif(string_agg(c.relname, ', '), ''), 'нет')
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity
union all
select 'Функций доступно сайту',
       count(*)::text
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')
union all
select 'Функции с правами владельца без безопасного пути',
       coalesce(nullif(string_agg(p.proname, ', '), ''), 'нет')
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef and not coalesce(p.proconfig::text like '%search_path%', false)
union all
select 'Ежедневные копии прогресса',
       case when to_regclass('public.progress_history') is not null then 'включены'
            else 'НЕ включены — запустите update-2026-11-25-history.sql' end;
