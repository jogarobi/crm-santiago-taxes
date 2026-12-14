-- Staff chat, @ references:
-- - ChatMessages."mentionedStaffIds": people @mentioned in a message. Only
--   active members of the conversation are kept. A mention notifies them
--   even when they muted the conversation.
-- - chat_inbox also returns unread mentions and the last message's mentions.
-- - chat_edit_message can replace the message's record links, so links that
--   are referenced inline stay in sync with the edited text.

alter table public."ChatMessages"
  add column "mentionedStaffIds" bigint[] not null default '{}';

drop function public.chat_send_message(bigint, bigint, text, jsonb, uuid);

create function public.chat_send_message(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_body text,
  p_links jsonb default '[]',
  p_client_key uuid default null,
  p_mentions bigint[] default '{}'
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_id bigint;
  v_existing_conversation bigint;
  v_mentions bigint[];
begin
  v_kind := public.chat_assert_member(p_conversation_id, p_staff_id);

  -- A retry of a send that already went through.
  if p_client_key is not null then
    select id, "conversationId" into v_id, v_existing_conversation
    from public."ChatMessages"
    where "senderStaffId" = p_staff_id and "clientKey" = p_client_key;
    if v_id is not null then
      if v_existing_conversation <> p_conversation_id then
        raise exception 'chat: client key already used' using errcode = 'CH003';
      end if;
      return v_id;
    end if;
  end if;

  if v_kind = 'direct' and exists (
    select 1
    from public."ConversationMembers" m
    join public."Staff" s on s.id = m."staffId"
    where m."conversationId" = p_conversation_id
      and m."staffId" <> p_staff_id
      and lower(s.status) <> 'active'
  ) then
    raise exception 'chat: this person is inactive' using errcode = 'CH002';
  end if;

  -- Keep only mentions of other active members of this conversation.
  select coalesce(array_agg(distinct m."staffId" order by m."staffId"), '{}')
  into v_mentions
  from public."ConversationMembers" m
  join public."Staff" s on s.id = m."staffId"
  where m."conversationId" = p_conversation_id
    and m."leftAt" is null
    and m."staffId" <> p_staff_id
    and lower(s.status) = 'active'
    and m."staffId" = any(coalesce(p_mentions, '{}'));

  begin
    insert into public."ChatMessages"
      ("conversationId", "senderStaffId", kind, body, "clientKey", "mentionedStaffIds")
    values (p_conversation_id, p_staff_id, 'message', p_body, p_client_key, v_mentions)
    returning id into v_id;
  exception when unique_violation then
    select id, "conversationId" into v_id, v_existing_conversation
    from public."ChatMessages"
    where "senderStaffId" = p_staff_id and "clientKey" = p_client_key;
    if v_existing_conversation is distinct from p_conversation_id then
      raise exception 'chat: client key already used' using errcode = 'CH003';
    end if;
    return v_id;
  end;

  insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId")
  select distinct v_id, l->>'entityType', (l->>'entityId')::bigint
  from jsonb_array_elements(coalesce(p_links, '[]')) l;

  update public."ConversationMembers"
  set "lastReadMessageId" = v_id
  where "conversationId" = p_conversation_id
    and "staffId" = p_staff_id
    and ("lastReadMessageId" is null or "lastReadMessageId" < v_id);

  return v_id;
end;
$$;

revoke all on function public.chat_send_message(bigint, bigint, text, jsonb, uuid, bigint[]) from public, anon, authenticated;
grant execute on function public.chat_send_message(bigint, bigint, text, jsonb, uuid, bigint[]) to service_role;

drop function public.chat_edit_message(bigint, bigint, text);

-- Edits a message within 15 minutes. With p_links, the message's record
-- links are replaced in the same transaction.
create function public.chat_edit_message(
  p_message_id bigint,
  p_staff_id bigint,
  p_body text,
  p_links jsonb default null
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.chat_lock_own_message(p_message_id, p_staff_id);

  if (select "createdAt" from public."ChatMessages" where id = p_message_id)
       < now() - interval '15 minutes' then
    raise exception 'chat: messages can only be edited for 15 minutes' using errcode = 'CH001';
  end if;

  if p_links is not null then
    delete from public."ChatMessageLinks" where "messageId" = p_message_id;
    insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId")
    select distinct p_message_id, l->>'entityType', (l->>'entityId')::bigint
    from jsonb_array_elements(p_links) l;
  end if;

  update public."ChatMessages"
  set body = p_body, "editedAt" = now()
  where id = p_message_id;
end;
$$;

revoke all on function public.chat_edit_message(bigint, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.chat_edit_message(bigint, bigint, text, jsonb) to service_role;

drop function public.chat_inbox(bigint);

create function public.chat_inbox(p_staff_id bigint)
returns table (
  conversation_id bigint,
  kind text,
  title text,
  created_at timestamptz,
  last_message_at timestamptz,
  muted boolean,
  last_read_message_id bigint,
  unread_count int,
  unread_mentions int,
  last_message_id bigint,
  last_message_kind text,
  last_message_body text,
  last_message_sender_staff_id bigint,
  last_message_deleted boolean,
  last_message_mentions bigint[]
)
language sql
stable
set search_path = ''
as $$
  select
    c.id,
    c.kind,
    c.title,
    c."createdAt",
    c."lastMessageAt",
    m."mutedAt" is not null,
    m."lastReadMessageId",
    u.unread_count,
    u.unread_mentions,
    lm.id,
    lm.kind,
    case when lm."deletedAt" is null then left(lm.body, 300) end,
    lm."senderStaffId",
    lm."deletedAt" is not null,
    coalesce(lm."mentionedStaffIds", '{}')
  from public."ConversationMembers" m
  join public."Conversations" c on c.id = m."conversationId"
  cross join lateral (
    select
      count(*)::int as unread_count,
      count(*) filter (where p_staff_id = any(x."mentionedStaffIds"))::int as unread_mentions
    from public."ChatMessages" x
    where x."conversationId" = c.id
      and x.id > coalesce(m."lastReadMessageId", 0)
      and x."deletedAt" is null
      and x."senderStaffId" is distinct from p_staff_id
  ) u
  left join lateral (
    select x.*
    from public."ChatMessages" x
    where x."conversationId" = c.id
    order by x.id desc
    limit 1
  ) lm on true
  where m."staffId" = p_staff_id
    and m."leftAt" is null
  order by coalesce(c."lastMessageAt", c."createdAt") desc, c.id desc;
$$;

revoke all on function public.chat_inbox(bigint) from public, anon, authenticated;
grant execute on function public.chat_inbox(bigint) to service_role;
