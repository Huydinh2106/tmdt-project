-- Persistent multi-turn chat history for WebGIS AI, scoped strictly to each authenticated user via RLS.

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  is_pinned boolean not null default false,
  context_unit_id uuid references public.admin_units(id) on delete set null,
  context_unit_name text check (context_unit_name is null or char_length(btrim(context_unit_name)) between 1 and 120),
  message_count integer not null default 0 check (message_count >= 0),
  last_message_preview text not null default '' check (char_length(last_message_preview) <= 300),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index ai_conversations_owner_recent_idx
  on public.ai_conversations (owner_id, is_pinned desc, last_message_at desc, id desc);

create trigger set_updated_at
  before update on public.ai_conversations
  for each row execute function private.set_updated_at();

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(btrim(content)) between 1 and 32000),
  visuals jsonb not null default '[]'::jsonb check (jsonb_typeof(visuals) = 'array'),
  citations jsonb not null default '[]'::jsonb check (jsonb_typeof(citations) = 'array'),
  map_actions jsonb not null default '[]'::jsonb check (jsonb_typeof(map_actions) = 'array'),
  suggested_follow_ups jsonb not null default '[]'::jsonb check (jsonb_typeof(suggested_follow_ups) = 'array'),
  tool_steps jsonb not null default '[]'::jsonb check (jsonb_typeof(tool_steps) = 'array'),
  is_error boolean not null default false,
  created_at timestamptz not null default now()
);

create index ai_messages_conversation_order_idx
  on public.ai_messages (conversation_id, created_at asc, id asc);

create function private.sync_ai_conversation_stats()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_preview text;
  v_count integer;
  v_last_at timestamptz;
begin
  if tg_op = 'INSERT' then
    v_preview := pg_catalog.left(
      coalesce(
        nullif(
          pg_catalog.btrim(
            pg_catalog.regexp_replace(
              pg_catalog.regexp_replace(new.content, '[*#`>]+', '', 'g'),
              '\s+',
              ' ',
              'g'
            )
          ),
          ''
        ),
        pg_catalog.btrim(new.content)
      ),
      240
    );

    update public.ai_conversations
    set
      message_count = message_count + 1,
      last_message_preview = v_preview,
      last_message_at = greatest(last_message_at, new.created_at)
    where id = new.conversation_id;

    return new;
  end if;

  if tg_op = 'DELETE' then
    if not exists (select 1 from public.ai_conversations where id = old.conversation_id) then
      return old;
    end if;

    select count(*)::integer
    into v_count
    from public.ai_messages
    where conversation_id = old.conversation_id;

    select
      pg_catalog.left(
        coalesce(
          nullif(
            pg_catalog.btrim(
              pg_catalog.regexp_replace(
                pg_catalog.regexp_replace(m.content, '[*#`>]+', '', 'g'),
                '\s+',
                ' ',
                'g'
              )
            ),
            ''
          ),
          pg_catalog.btrim(m.content)
        ),
        240
      ),
      m.created_at
    into v_preview, v_last_at
    from public.ai_messages m
    where m.conversation_id = old.conversation_id
    order by m.created_at desc, m.id desc
    limit 1;

    update public.ai_conversations c
    set
      message_count = coalesce(v_count, 0),
      last_message_preview = coalesce(v_preview, ''),
      last_message_at = coalesce(v_last_at, c.created_at)
    where c.id = old.conversation_id;

    return old;
  end if;

  return null;
end;
$$;

revoke all on function private.sync_ai_conversation_stats() from public, anon, authenticated;

create trigger sync_ai_conversation_stats
  after insert or delete on public.ai_messages
  for each row execute function private.sync_ai_conversation_stats();

alter table public.ai_conversations enable row level security;
revoke all on public.ai_conversations from public, anon, authenticated;
grant all on public.ai_conversations to service_role;
grant select, delete,
  insert (id, owner_id, title, is_pinned, context_unit_id, context_unit_name),
  update (title, is_pinned, context_unit_id, context_unit_name)
  on public.ai_conversations to authenticated;

create policy manage_own_ai_conversations on public.ai_conversations
  for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

alter table public.ai_messages enable row level security;
revoke all on public.ai_messages from public, anon, authenticated;
grant all on public.ai_messages to service_role;
grant select, delete,
  insert (id, conversation_id, role, content, visuals, citations, map_actions, suggested_follow_ups, tool_steps, is_error, created_at)
  on public.ai_messages to authenticated;

create policy manage_own_ai_messages on public.ai_messages
  for all to authenticated
  using (
    exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id
        and c.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id
        and c.owner_id = (select auth.uid())
    )
  );
