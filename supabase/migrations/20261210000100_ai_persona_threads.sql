alter table public.conversations
  add column if not exists persona_key text;

create unique index if not exists conversations_user_persona_thread_idx
  on public.conversations (user_id, persona_key)
  where persona_key is not null;

create or replace function public.create_persona_thread(
  requested_persona_key text,
  requested_persona_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  conversation_id uuid;
begin
  if current_user_id is null then
    raise exception 'Authentication is required to open a persona thread.';
  end if;

  if requested_persona_key is null
    or requested_persona_key !~ '^[a-z0-9][a-z0-9_-]{0,63}$'
    or requested_persona_name is null
    or char_length(btrim(requested_persona_name)) not between 1 and 160 then
    raise exception 'A valid persona key and name are required.';
  end if;

  insert into public.conversations (user_id, title, persona_key)
  values (current_user_id, btrim(requested_persona_name), requested_persona_key)
  on conflict (user_id, persona_key) where persona_key is not null do nothing
  returning id into conversation_id;

  if conversation_id is null then
    select id into conversation_id
    from public.conversations
    where user_id = current_user_id
      and persona_key = requested_persona_key;
  end if;

  return conversation_id;
end;
$$;

revoke all on function public.create_persona_thread(text, text) from public;
grant execute on function public.create_persona_thread(text, text) to authenticated;

notify pgrst, 'reload schema';
