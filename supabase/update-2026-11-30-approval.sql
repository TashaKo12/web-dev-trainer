-- Обновление: регистрацию ученика подтверждает педагог.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен.
-- Сначала должны быть запущены update-2026-11-30-teacher-requests.sql и update-2026-11-30-security.sql.
--
-- • При регистрации ученик выбирает педагога. Новый аккаунт ждёт подтверждения: курсы откроются,
--   когда любой педагог нажмёт «Подтвердить» в кабинете. «Отклонить» удаляет аккаунт (копия остаётся в истории).
-- • Все аккаунты, которые уже есть, считаются подтверждёнными — их прогресс и вход не меняются.
-- • Неподтверждённые ученики не попадают в рейтинг.

do $$
begin
  if to_regclass('public.requests') is null then
    raise exception 'Сначала запустите update-2026-11-30-teacher-requests.sql';
  end if;
  if to_regprocedure('public.guard_check()') is null then
    raise exception 'Сначала запустите update-2026-11-30-security.sql';
  end if;
end;
$$;

-- default true: все существующие аккаунты сразу подтверждены
alter table public.progress add column if not exists approved boolean not null default true;
alter table public.progress add column if not exists approved_at timestamptz;
alter table public.progress add column if not exists approved_by text;

-- Регистрация: теперь с выбором педагога. Старый вариант без педагога убирается.
drop function if exists public.create_participant(text, text, jsonb);

create or replace function public.create_participant(p_name text, p_surname3 text, p_data jsonb, p_teacher uuid)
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
      insert into progress (code, data, name, surname3, teacher_id, approved)
      values (v_code, p_data, v_name, v_surname, p_teacher, false);
      return v_code;
    exception when unique_violation then
      -- такой код уже есть — придумываем другой
    end;
  end loop;
end;
$$;

-- Вход: прогресс, подпись, подтверждён ли аккаунт и кто педагог.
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
    'teacher', (select teacher_first_name(a.name) from admins a where a.id = p.teacher_id)
  ) into v
  from progress p where p.code = p_code;
  if v is null then
    perform guard_miss();
  end if;
  return v;
end;
$$;

-- Педагог подтверждает регистрацию.
create or replace function public.admin_approve(p_admin text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin text;
begin
  select name into v_admin from admins where code = p_admin;
  if v_admin is null then
    perform pg_sleep(1);
    raise exception 'not admin';
  end if;
  update progress set approved = true, approved_at = now(), approved_by = v_admin
  where code = p_code and not approved;
  return found;
end;
$$;

-- Рейтинг: только подтверждённые ученики.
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
    where name is not null and approved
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

-- Сводка педагога: плюс «подтверждён ли».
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

revoke all on function public.create_participant(text, text, jsonb, uuid) from public, anon, authenticated;
revoke all on function public.load_progress(text) from public, anon, authenticated;
revoke all on function public.admin_approve(text, text) from public, anon, authenticated;
revoke all on function public.leaderboard_rows(text, text) from public, anon, authenticated;
revoke all on function public.admin_overview(text) from public, anon, authenticated;
grant execute on function public.create_participant(text, text, jsonb, uuid) to anon;
grant execute on function public.load_progress(text) to anon;
grant execute on function public.admin_approve(text, text) to anon;
grant execute on function public.admin_overview(text) to anon;

notify pgrst, 'reload schema';

select count(*) filter (where approved) as "Подтверждено аккаунтов",
       count(*) filter (where not approved) as "Ждут подтверждения"
from public.progress;
