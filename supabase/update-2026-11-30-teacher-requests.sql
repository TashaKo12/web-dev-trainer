-- Обновление: «Мой педагог» и запросы ученику.
-- Supabase → SQL Editor → New query → вставить весь файл → Run. Повторный запуск безопасен:
-- прогресс учеников не меняется, выбранные педагоги и запросы сохраняются.
--
-- 1. Ученик выбирает своего педагога из списка педагогов сайта (таблица admins).
--    Ученику видны только имена педагогов — без фамилий и ключей.
-- 2. Педагог может попросить ученика уточнить данные: имя и фамилию, педагога или ответить на вопрос.
--    Ученик увидит запрос при следующем входе на сайт, ответ появится в кабинете педагога.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'admins' and column_name = 'id' and data_type = 'uuid'
  ) then
    raise exception 'Сначала запустите update-2026-11-17-teachers.sql';
  end if;
end;
$$;

-- Выбранный педагог. Если педагога удалят из admins, у ученика просто станет «не выбран».
alter table public.progress add column if not exists teacher_id uuid references public.admins(id) on delete set null;

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  code text not null references public.progress(code) on delete cascade,
  teacher text not null,
  fields text[] not null default '{}',
  question text,
  answer text,
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists requests_code on public.requests (code);

alter table public.requests enable row level security;
revoke all on public.requests from public;
do $$
begin
  revoke all on public.requests from anon, authenticated;
exception when undefined_object then null;
end;
$$;

-- Имя педагога для ученика: «Кондратюк Татьяна» → «Татьяна».
create or replace function public.teacher_first_name(p_name text)
returns text
language sql
immutable
as $$
  select coalesce(nullif(split_part(btrim(p_name), ' ', 2), ''), btrim(p_name));
$$;

-- Список педагогов и педагог этого ученика (p_code может быть пустым).
create or replace function public.list_teachers(p_code text default null)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'teachers', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'name', teacher_first_name(name)) order by teacher_first_name(name))
      from admins
    ), '[]'::jsonb),
    'mine', (select teacher_id from progress where code = p_code)
  );
$$;

-- Ученик выбирает педагога (null — «не выбран»).
create or replace function public.set_teacher(p_code text, p_teacher uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_teacher is not null and not exists (select 1 from admins where id = p_teacher) then
    raise exception 'unknown teacher';
  end if;
  update progress set teacher_id = p_teacher where code = p_code;
  return found;
end;
$$;

-- Открытые запросы ученику.
create or replace function public.my_requests(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'teacher', teacher_first_name(teacher), 'fields', to_jsonb(fields), 'question', question, 'created_at', created_at
  ) order by created_at), '[]'::jsonb)
  from requests where code = p_code and answered_at is null;
$$;

-- Ответ ученика: обновляет то, что просили уточнить, и закрывает запрос.
create or replace function public.answer_request(p_code text, p_id uuid, p_name text, p_surname3 text, p_teacher uuid, p_answer text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r requests;
  v_name text := initcap(btrim(coalesce(p_name, '')));
  v_surname text := initcap(btrim(coalesce(p_surname3, '')));
  v_answer text := nullif(btrim(coalesce(p_answer, '')), '');
begin
  select * into r from requests where id = p_id and code = p_code and answered_at is null;
  if r.id is null then
    return null;
  end if;
  if 'name' = any(r.fields) then
    if v_name !~ '^[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё -]{0,29}$' then
      raise exception 'invalid name';
    end if;
    if v_surname !~ '^[A-Za-zА-Яа-яЁё]{3}$' then
      raise exception 'invalid surname';
    end if;
    update progress set name = v_name, surname3 = v_surname where code = p_code;
  end if;
  if 'teacher' = any(r.fields) then
    if p_teacher is null or not exists (select 1 from admins where id = p_teacher) then
      raise exception 'unknown teacher';
    end if;
    update progress set teacher_id = p_teacher where code = p_code;
  end if;
  if r.question is not null and v_answer is null then
    raise exception 'empty answer';
  end if;
  if length(coalesce(v_answer, '')) > 1000 then
    raise exception 'answer too long';
  end if;
  update requests set answer = v_answer, answered_at = now() where id = p_id;
  return (select jsonb_build_object('name', name, 'surname3', surname3) from progress where code = p_code);
end;
$$;

-- Педагог отправляет запрос. Прежний неотвеченный запрос этому ученику заменяется новым.
create or replace function public.admin_request(p_admin text, p_code text, p_fields text[], p_question text)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_admin text;
  v_fields text[] := array(select distinct f from unnest(coalesce(p_fields, '{}')) f where f in ('name', 'teacher'));
  v_question text := nullif(btrim(coalesce(p_question, '')), '');
begin
  select name into v_admin from admins where code = p_admin;
  if v_admin is null then
    perform pg_sleep(1);
    raise exception 'not admin';
  end if;
  if cardinality(v_fields) = 0 and v_question is null then
    raise exception 'empty request';
  end if;
  if length(coalesce(v_question, '')) > 500 then
    raise exception 'question too long';
  end if;
  if not exists (select 1 from progress where code = p_code) then
    return false;
  end if;
  delete from requests where code = p_code and answered_at is null;
  insert into requests (code, teacher, fields, question) values (p_code, v_admin, v_fields, v_question);
  return true;
end;
$$;

-- Педагог убирает запрос (неотвеченный — отменяет, отвеченный — убирает из списка).
create or replace function public.admin_delete_request(p_admin text, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from admins where code = p_admin) then
    perform pg_sleep(1);
    raise exception 'not admin';
  end if;
  delete from requests where id = p_id;
  return found;
end;
$$;

-- Сводка педагога: то же, что раньше, плюс педагог каждого ученика и запросы.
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
        'teacher_id', p.teacher_id,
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

revoke all on function public.teacher_first_name(text) from public, anon, authenticated;
revoke all on function public.list_teachers(text) from public, authenticated;
revoke all on function public.set_teacher(text, uuid) from public, authenticated;
revoke all on function public.my_requests(text) from public, authenticated;
revoke all on function public.answer_request(text, uuid, text, text, uuid, text) from public, authenticated;
revoke all on function public.admin_request(text, text, text[], text) from public, authenticated;
revoke all on function public.admin_delete_request(text, uuid) from public, authenticated;
revoke all on function public.admin_overview(text) from public, authenticated;

grant execute on function public.list_teachers(text) to anon;
grant execute on function public.set_teacher(text, uuid) to anon;
grant execute on function public.my_requests(text) to anon;
grant execute on function public.answer_request(text, uuid, text, text, uuid, text) to anon;
grant execute on function public.admin_request(text, text, text[], text) to anon;
grant execute on function public.admin_delete_request(text, uuid) to anon;
grant execute on function public.admin_overview(text) to anon;

notify pgrst, 'reload schema';

select teacher_first_name(name) as "Педагоги в списке для учеников" from public.admins order by 1;
