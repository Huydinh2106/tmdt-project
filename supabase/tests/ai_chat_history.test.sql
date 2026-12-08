begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-000000000091', 'ai-owner@example.test'),
  ('00000000-0000-4000-8000-000000000092', 'ai-other@example.test');

insert into public.ai_conversations (id, owner_id, title) values
  ('91000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000091', 'Phân tích thị trường Hà Nội'),
  ('92000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000092', 'Phân tích riêng của người khác');

insert into public.ai_messages (id, conversation_id, role, content) values
  ('92000000-0000-4000-8000-000000000011', '92000000-0000-4000-8000-000000000001', 'user', 'Câu hỏi bí mật');

-- 1-2. Anonymous access is blocked
set local role anon;
select throws_ok(
  'select id from public.ai_conversations',
  '42501',
  null,
  'Anonymous sessions cannot read ai_conversations'
);
select throws_ok(
  'select id from public.ai_messages',
  '42501',
  null,
  'Anonymous sessions cannot read ai_messages'
);
reset role;

-- Authenticate as user 91
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000091', true);
set local role authenticated;

-- 3-4. User only sees own conversations and messages
select is(
  (select count(*) from public.ai_conversations),
  1::bigint,
  'Authenticated user only sees their own AI conversations'
);
select is(
  (select count(*) from public.ai_messages),
  0::bigint,
  'Authenticated user cannot read messages from another user conversation'
);

-- 5-7. Ownership & column-grant tampering protection
select throws_ok(
  $q$insert into public.ai_conversations (owner_id, title) values ('00000000-0000-4000-8000-000000000092', 'Giả mạo')$q$,
  '42501',
  null,
  'Authenticated user cannot create a conversation owned by someone else'
);
select throws_ok(
  $q$insert into public.ai_messages (conversation_id, role, content) values ('92000000-0000-4000-8000-000000000001', 'user', 'Chèn trái phép')$q$,
  '42501',
  null,
  'Authenticated user cannot insert messages into another user conversation'
);
select throws_ok(
  $q$update public.ai_conversations set message_count = 999 where id = '91000000-0000-4000-8000-000000000001'$q$,
  '42501',
  null,
  'Clients cannot directly tamper with computed message_count'
);

-- 8-9. Trigger automatically syncs message_count and stripped last_message_preview on INSERT
insert into public.ai_messages (id, conversation_id, role, content) values
  ('91000000-0000-4000-8000-000000000011', '91000000-0000-4000-8000-000000000001', 'user', 'So sánh dân số Hà Nội'),
  ('91000000-0000-4000-8000-000000000012', '91000000-0000-4000-8000-000000000001', 'assistant', '**Hà Nội** hiện dẫn đầu về quy mô dân số.');

select is(
  (select message_count from public.ai_conversations where id = '91000000-0000-4000-8000-000000000001'),
  2,
  'Inserting messages increments conversation message_count automatically'
);
select is(
  (select last_message_preview from public.ai_conversations where id = '91000000-0000-4000-8000-000000000001'),
  'Hà Nội hiện dẫn đầu về quy mô dân số.',
  'Trigger strips markdown symbols in last_message_preview'
);

-- 10-11. Deleting a message recalculates stats; renaming/pinning works for owner
delete from public.ai_messages where id = '91000000-0000-4000-8000-000000000012';
update public.ai_conversations
set title = 'Báo cáo Hà Nội đã ghim', is_pinned = true
where id = '91000000-0000-4000-8000-000000000001';

select is(
  (select message_count from public.ai_conversations where id = '91000000-0000-4000-8000-000000000001'),
  1,
  'Deleting a message recalculates conversation message_count'
);
select is(
  (select is_pinned from public.ai_conversations where id = '91000000-0000-4000-8000-000000000001'),
  true,
  'Owner can rename and pin their own conversation'
);

-- 12. Deleting conversation cascades to messages
delete from public.ai_conversations where id = '91000000-0000-4000-8000-000000000001';
select is(
  (select count(*) from public.ai_messages where conversation_id = '91000000-0000-4000-8000-000000000001'),
  0::bigint,
  'Deleting conversation cascades deletion to its messages'
);

reset role;

select * from finish();
rollback;
