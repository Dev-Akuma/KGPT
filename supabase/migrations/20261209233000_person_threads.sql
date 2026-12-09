create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index people_user_name_idx
  on public.people (user_id, display_name);

alter table public.conversations
  add column person_id uuid;

alter table public.conversations
  add constraint conversations_person_user_fkey
  foreign key (person_id, user_id)
  references public.people (id, user_id)
  on delete cascade;

create unique index conversations_one_thread_per_person_idx
  on public.conversations (person_id)
  where person_id is not null;

alter table public.people enable row level security;

create policy "Users manage their own people"
on public.people
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.people to authenticated;

create or replace function public.create_person_thread(person_name text)
returns table (new_person_id uuid, new_conversation_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  created_person_id uuid;
  created_conversation_id uuid;
  normalized_name text := btrim(person_name);
begin
  if current_user_id is null then
    raise exception 'Authentication is required to create a person thread.';
  end if;

  if normalized_name is null or char_length(normalized_name) not between 1 and 160 then
    raise exception 'Person name must be between 1 and 160 characters.';
  end if;

  insert into public.people (user_id, display_name)
  values (current_user_id, normalized_name)
  returning id into created_person_id;

  insert into public.conversations (user_id, title, person_id)
  values (current_user_id, normalized_name, created_person_id)
  returning id into created_conversation_id;

  return query select created_person_id, created_conversation_id;
end;
$$;

revoke all on function public.create_person_thread(text) from public;
grant execute on function public.create_person_thread(text) to authenticated;
