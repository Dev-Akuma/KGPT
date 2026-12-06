create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  memory_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'New Chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create index conversations_user_updated_idx
  on public.conversations (user_id, updated_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  generation_status text not null default 'complete'
    check (generation_status in ('streaming', 'complete', 'failed')),
  created_at timestamptz not null default now(),
  foreign key (conversation_id, user_id)
    references public.conversations (id, user_id) on delete cascade,
  unique (id, user_id)
);

create index messages_conversation_created_idx
  on public.messages (conversation_id, created_at);

create or replace function public.touch_conversation_on_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.conversations
  set updated_at = now()
  where id = new.conversation_id
    and user_id = new.user_id;
  return new;
end;
$$;

create trigger messages_touch_conversation
after insert on public.messages
for each row execute function public.touch_conversation_on_message();

create table public.memory_entities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entity_type text not null
    check (entity_type in ('user', 'person', 'project', 'organization', 'place', 'other')),
  display_name text not null check (char_length(display_name) between 1 and 160),
  aliases text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);

create unique index memory_entities_one_user_entity_idx
  on public.memory_entities (user_id)
  where entity_type = 'user';

create index memory_entities_user_type_idx
  on public.memory_entities (user_id, entity_type);

create table public.memory_assertions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subject_entity_id uuid not null,
  predicate text not null check (char_length(predicate) between 1 and 100),
  object_entity_id uuid,
  object_value jsonb,
  memory_type text not null
    check (memory_type in (
      'preference',
      'identity',
      'goal',
      'project',
      'relationship',
      'routine',
      'pattern',
      'temporary_context',
      'other'
    )),
  scope text not null default 'global',
  tags text[] not null default '{}',
  status text not null default 'proposed'
    check (status in ('proposed', 'active', 'superseded', 'retracted', 'rejected')),
  sensitivity text not null default 'ordinary'
    check (sensitivity in ('ordinary', 'sensitive')),
  consented_at timestamptz,
  valid_from timestamptz not null default now(),
  valid_until timestamptz,
  replaces_assertion_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (subject_entity_id, user_id)
    references public.memory_entities (id, user_id) on delete cascade,
  foreign key (object_entity_id, user_id)
    references public.memory_entities (id, user_id) on delete cascade,
  foreign key (replaces_assertion_id)
    references public.memory_assertions (id) on delete cascade,
  check ((object_entity_id is not null) <> (object_value is not null)),
  check (valid_until is null or valid_until >= valid_from),
  check (status <> 'superseded' or valid_until is not null),
  check (sensitivity <> 'sensitive' or consented_at is not null),
  unique (id, user_id)
);

create index memory_assertions_user_scope_status_idx
  on public.memory_assertions (user_id, scope, status, memory_type, updated_at desc);

create index memory_assertions_tags_idx
  on public.memory_assertions using gin (tags);

create index memory_assertions_replaces_idx
  on public.memory_assertions (replaces_assertion_id)
  where replaces_assertion_id is not null;

create table public.memory_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  assertion_id uuid not null,
  source_message_id uuid references public.messages (id) on delete set null,
  source_state text not null default 'available'
    check (source_state in ('available', 'deleted', 'unavailable')),
  evidence_kind text not null
    check (evidence_kind in (
      'direct',
      'repeated',
      'inferred',
      'user_confirmed',
      'manual',
      'correction'
    )),
  source_excerpt text check (
    source_excerpt is null or char_length(source_excerpt) <= 500
  ),
  observed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (assertion_id, user_id)
    references public.memory_assertions (id, user_id) on delete cascade
);

create index memory_evidence_assertion_observed_idx
  on public.memory_evidence (assertion_id, observed_at desc);

create index memory_evidence_source_message_idx
  on public.memory_evidence (source_message_id)
  where source_message_id is not null;

create or replace function public.validate_memory_evidence_source()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source_message_id is not null and not exists (
    select 1
    from public.messages message
    where message.id = new.source_message_id
      and message.user_id = new.user_id
  ) then
    raise exception 'Evidence source must belong to the same user.';
  end if;

  return new;
end;
$$;

create trigger memory_evidence_validate_source
before insert or update of source_message_id, user_id on public.memory_evidence
for each row execute function public.validate_memory_evidence_source();

create table public.memory_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  assertion_id uuid not null,
  event_type text not null
    check (event_type in ('created', 'status_changed')),
  old_status text,
  new_status text,
  actor_user_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (assertion_id, user_id)
    references public.memory_assertions (id, user_id) on delete cascade
);

create index memory_events_assertion_created_idx
  on public.memory_events (assertion_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger conversations_set_updated_at
before update on public.conversations
for each row execute function public.set_updated_at();

create trigger memory_entities_set_updated_at
before update on public.memory_entities
for each row execute function public.set_updated_at();

create trigger memory_assertions_set_updated_at
before update on public.memory_assertions
for each row execute function public.set_updated_at();

create or replace function public.prevent_memory_assertion_rewrite()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if row(
    old.user_id,
    old.subject_entity_id,
    old.predicate,
    old.object_entity_id,
    old.object_value,
    old.memory_type,
    old.scope,
    old.tags,
    old.sensitivity,
    old.consented_at,
    old.valid_from,
    old.replaces_assertion_id,
    old.created_at
  ) is distinct from row(
    new.user_id,
    new.subject_entity_id,
    new.predicate,
    new.object_entity_id,
    new.object_value,
    new.memory_type,
    new.scope,
    new.tags,
    new.sensitivity,
    new.consented_at,
    new.valid_from,
    new.replaces_assertion_id,
    new.created_at
  ) then
    raise exception 'Memory assertion content is immutable; create a replacement assertion.';
  end if;

  if old.status in ('superseded', 'retracted', 'rejected')
     and new.status is distinct from old.status then
    raise exception 'A historical or rejected memory assertion cannot be reactivated.';
  end if;

  return new;
end;
$$;

create trigger memory_assertions_prevent_rewrite
before update on public.memory_assertions
for each row execute function public.prevent_memory_assertion_rewrite();

create or replace function public.validate_memory_assertion_replacement()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.replaces_assertion_id is not null and not exists (
    select 1
    from public.memory_assertions assertion
    where assertion.id = new.replaces_assertion_id
      and assertion.user_id = new.user_id
  ) then
    raise exception 'A replacement assertion must belong to the same user.';
  end if;

  return new;
end;
$$;

create trigger memory_assertions_validate_replacement
before insert or update of replaces_assertion_id, user_id on public.memory_assertions
for each row execute function public.validate_memory_assertion_replacement();

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  preferred_name text;
begin
  preferred_name := coalesce(
    nullif(left(new.raw_user_meta_data ->> 'full_name', 160), ''),
    nullif(left(new.raw_user_meta_data ->> 'name', 160), ''),
    'You'
  );

  insert into public.profiles (id, display_name)
  values (new.id, preferred_name)
  on conflict (id) do nothing;

  insert into public.memory_entities (user_id, entity_type, display_name)
  values (new.id, 'user', preferred_name)
  on conflict do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

insert into public.profiles (id, display_name)
select
  id,
  coalesce(
    nullif(left(raw_user_meta_data ->> 'full_name', 160), ''),
    nullif(left(raw_user_meta_data ->> 'name', 160), ''),
    'You'
  )
from auth.users
on conflict (id) do nothing;

insert into public.memory_entities (user_id, entity_type, display_name)
select
  id,
  'user',
  coalesce(
    nullif(left(raw_user_meta_data ->> 'full_name', 160), ''),
    nullif(left(raw_user_meta_data ->> 'name', 160), ''),
    'You'
  )
from auth.users
on conflict do nothing;

create or replace function public.mark_message_evidence_deleted()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.memory_evidence
  set source_message_id = null,
      source_state = 'deleted'
  where source_message_id = old.id;

  return old;
end;
$$;

create trigger messages_mark_evidence_deleted
before delete on public.messages
for each row execute function public.mark_message_evidence_deleted();

create or replace function public.record_memory_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.memory_events (
      user_id,
      assertion_id,
      event_type,
      new_status,
      actor_user_id
    )
    values (
      new.user_id,
      new.id,
      'created',
      new.status,
      auth.uid()
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.memory_events (
      user_id,
      assertion_id,
      event_type,
      old_status,
      new_status,
      actor_user_id
    )
    values (
      new.user_id,
      new.id,
      'status_changed',
      old.status,
      new.status,
      auth.uid()
    );
  end if;

  return new;
end;
$$;

create trigger memory_assertions_record_event
after insert or update on public.memory_assertions
for each row execute function public.record_memory_event();

alter table public.profiles enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.memory_entities enable row level security;
alter table public.memory_assertions enable row level security;
alter table public.memory_evidence enable row level security;
alter table public.memory_events enable row level security;

create policy "Users manage their own profile"
on public.profiles
for all
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

create policy "Users manage their own conversations"
on public.conversations
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage messages in their own conversations"
on public.messages
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own memory entities"
on public.memory_entities
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage their own memory assertions"
on public.memory_assertions
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Users manage evidence for their own memories"
on public.memory_evidence
for all
to authenticated
using (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.memory_assertions assertion
    where assertion.id = memory_evidence.assertion_id
      and assertion.user_id = (select auth.uid())
  )
)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.memory_assertions assertion
    where assertion.id = memory_evidence.assertion_id
      and assertion.user_id = (select auth.uid())
  )
);

create policy "Users can read their own memory events"
on public.memory_events
for select
to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete
on public.profiles,
   public.conversations,
   public.messages,
   public.memory_entities,
   public.memory_assertions,
   public.memory_evidence
to authenticated;

grant select on public.memory_events to authenticated;

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'conversations'
    ) then
      alter publication supabase_realtime add table public.conversations;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'memory_assertions'
    ) then
      alter publication supabase_realtime add table public.memory_assertions;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'profiles'
    ) then
      alter publication supabase_realtime add table public.profiles;
    end if;
  end if;
end;
$$;
