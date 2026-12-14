-- Staff chat review fixes:
-- - Membership writes lock the conversation row first, so two members
--   removing each other can't deadlock.
-- - Inactive staff can't act in chats and get no Realtime events.
-- - Sending also moves the sender's read marker, in the same transaction.
-- - chat_messages_page reads a page of messages with the membership check in
--   the same statement (one snapshot), so a removed member can't read
--   messages posted after removal.

create or replace function public.chat_assert_member(p_conversation_id bigint, p_staff_id bigint)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  -- Serializes membership changes and sends per conversation. Sends already
  -- update this row (lastMessageAt), so this adds no new contention.
  select c.kind into v_kind
  from public."Conversations" c
  where c.id = p_conversation_id
  for update;

  if v_kind is null or not exists (
    select 1
    from public."ConversationMembers" m
    join public."Staff" s on s.id = m."staffId"
    where m."conversationId" = p_conversation_id
      and m."staffId" = p_staff_id
      and m."leftAt" is null
      and lower(s.status) = 'active'
  ) then
    raise exception 'chat: not a member' using errcode = 'P0002';
  end if;
  return v_kind;
end;
$$;

-- No topic for inactive staff: they get no Realtime events.
create or replace function public.chat_staff_topic(p_staff_id bigint)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select 'chat:user:' || coalesce(
    s."userId"::text,
    (
      select u.id::text
      from auth.users u
      where s.email is not null and lower(u.email) = lower(s.email)
      limit 1
    )
  )
  from public."Staff" s
  where s.id = p_staff_id
    and lower(s.status) = 'active';
$$;

create or replace function public.chat_send_message(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_body text,
  p_links jsonb default '[]'
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform public.chat_assert_member(p_conversation_id, p_staff_id);

  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
  values (p_conversation_id, p_staff_id, 'message', p_body)
  returning id into v_id;

  insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId")
  select distinct v_id, l->>'entityType', (l->>'entityId')::bigint
  from jsonb_array_elements(coalesce(p_links, '[]')) l;

  -- Sending marks the conversation read up to this message.
  update public."ConversationMembers"
  set "lastReadMessageId" = v_id
  where "conversationId" = p_conversation_id
    and "staffId" = p_staff_id
    and ("lastReadMessageId" is null or "lastReadMessageId" < v_id);

  return v_id;
end;
$$;

-- A page of messages, newest first, only while the caller is an active
-- member. Empty otherwise. Deleted messages come back with an empty body.
create or replace function public.chat_messages_page(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_before bigint,
  p_limit int
)
returns table (
  id bigint,
  "conversationId" bigint,
  kind text,
  "senderStaffId" bigint,
  body text,
  "createdAt" timestamptz,
  "editedAt" timestamptz,
  "deletedAt" timestamptz,
  "senderFirstName" text,
  "senderLastName" text,
  links jsonb
)
language sql
stable
set search_path = ''
as $$
  select
    m.id,
    m."conversationId",
    m.kind,
    m."senderStaffId",
    case when m."deletedAt" is null then m.body else '' end,
    m."createdAt",
    m."editedAt",
    m."deletedAt",
    s."firstName",
    s."lastName",
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object('entityType', l."entityType", 'entityId', l."entityId")
          order by l.id
        )
        from public."ChatMessageLinks" l
        where l."messageId" = m.id
      ),
      '[]'::jsonb
    )
  from public."ChatMessages" m
  left join public."Staff" s on s.id = m."senderStaffId"
  where m."conversationId" = p_conversation_id
    and (p_before is null or m.id < p_before)
    and exists (
      select 1
      from public."ConversationMembers" cm
      join public."Staff" st on st.id = cm."staffId"
      where cm."conversationId" = p_conversation_id
        and cm."staffId" = p_staff_id
        and cm."leftAt" is null
        and lower(st.status) = 'active'
    )
  order by m.id desc
  limit greatest(least(p_limit, 101), 1);
$$;

revoke all on function public.chat_messages_page(bigint, bigint, bigint, int) from public, anon, authenticated;
grant execute on function public.chat_messages_page(bigint, bigint, bigint, int) to service_role;
