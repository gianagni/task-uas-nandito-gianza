begin;

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  avatar_url text,
  updated_at timestamptz default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  color text not null,
  icon text not null default 'briefcase',
  created_at timestamptz default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  category_id uuid not null references public.categories(id) on delete restrict,
  title text not null,
  description text not null default '',
  priority text not null check (priority in ('high', 'medium', 'low')),
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  due_date timestamptz not null,
  note text,
  history jsonb not null default '[]',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index categories_user_id_idx on public.categories (user_id);
create index tasks_user_id_due_date_idx on public.tasks (user_id, due_date);
create index tasks_category_id_idx on public.tasks (category_id);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tasks enable row level security;

revoke all on public.profiles, public.categories, public.tasks from public, anon, authenticated;
grant select, insert, update, delete on public.profiles, public.categories, public.tasks to authenticated;

create policy profiles_owner_select on public.profiles
  for select to authenticated using ((select auth.uid()) = id);
create policy profiles_owner_insert on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);
create policy profiles_owner_update on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy profiles_owner_delete on public.profiles
  for delete to authenticated using ((select auth.uid()) = id);

create policy categories_owner_select on public.categories
  for select to authenticated using ((select auth.uid()) = user_id);
create policy categories_owner_insert on public.categories
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy categories_owner_update on public.categories
  for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy categories_owner_delete on public.categories
  for delete to authenticated using ((select auth.uid()) = user_id);

create policy tasks_owner_select on public.tasks
  for select to authenticated using ((select auth.uid()) = user_id);
create policy tasks_owner_insert on public.tasks
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories as category
      where category.id = category_id and category.user_id = (select auth.uid())
    )
  );
create policy tasks_owner_update on public.tasks
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.categories as category
      where category.id = category_id and category.user_id = (select auth.uid())
    )
  );
create policy tasks_owner_delete on public.tasks
  for delete to authenticated using ((select auth.uid()) = user_id);

-- The row update and its history entries are saved together.
create function public.record_task_history()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  event_time timestamptz := statement_timestamp();
  status_label text;
begin
  if tg_op = 'INSERT' then
    new.history := jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'timestamp', event_time, 'action', 'Task created'
    ));
    return new;
  end if;

  new.history := old.history;
  if new.status is distinct from old.status then
    status_label := case new.status
      when 'todo' then 'Todo'
      when 'in_progress' then 'In Progress'
      when 'done' then 'Done'
    end;
    new.history := new.history || jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'timestamp', event_time,
      'action', 'Status changed to ' || status_label
    ));
  end if;

  if row(new.title, new.description, new.category_id, new.priority, new.due_date, new.note)
    is distinct from
    row(old.title, old.description, old.category_id, old.priority, old.due_date, old.note) then
    new.history := new.history || jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid(), 'timestamp', event_time, 'action', 'Task details updated'
    ));
  end if;

  new.updated_at := event_time;
  return new;
end;
$$;

revoke execute on function public.record_task_history() from public, anon, authenticated;

create trigger tasks_record_history
  before insert or update on public.tasks
  for each row execute function public.record_task_history();

-- Public URLs can serve images. Storage write and listing policies remain folder-scoped.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do update set public = excluded.public;

create policy avatars_owner_select on storage.objects
  for select to authenticated using (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy avatars_owner_insert on storage.objects
  for insert to authenticated with check (
    bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy avatars_owner_update on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

commit;
