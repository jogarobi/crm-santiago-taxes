-- Staff chat, phase 2:
-- - Client keys make sends idempotent: a retried send returns the first
--   message instead of creating a duplicate.
-- - Messages can only be edited for 15 minutes (SQLSTATE CH001).
-- - Direct chats with an inactive person are read-only (SQLSTATE CH002).
-- - When a staff member is set inactive, they are removed from their groups.
-- - Read-marker changes are sent to every member, for read receipts.

alter table public."ChatMessages" add column "clientKey" uuid;

create unique index chat_messages_client_key_idx
  on public."ChatMessages" ("senderStaffId", "clientKey")
  where "clientKey" is not null;

drop function public.chat_send_message(bigint, bigint, text, jsonb);

create function public.chat_send_message(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_body text,
  p_links jsonb default '[]',
  p_client_key uuid default null
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
  v_id bigint;
begin
  v_kind := public.chat_assert_member(p_conversation_id, p_staff_id);

  -- A retry of a send that already went through.
  if p_client_key is not null then
    select id into v_id
    from public."ChatMessages"
    where "senderStaffId" = p_staff_id and "clientKey" = p_client_key;
    if v_id is not null then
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

  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body, "clientKey")
  values (p_conversation_id, p_staff_id, 'message', p_body, p_client_key)
  returning id into v_id;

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

revoke all on function public.chat_send_message(bigint, bigint, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.chat_send_message(bigint, bigint, text, jsonb, uuid) to service_role;

create or replace function public.chat_edit_message(
  p_message_id bigint,
  p_staff_id bigint,
  p_body text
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

  update public."ChatMessages"
  set body = p_body, "editedAt" = now()
  where id = p_message_id;
end;
$$;

-- Read markers go to every member now (read receipts), not just the reader.
create or replace function public.chat_members_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and new."lastReadMessageId" is distinct from old."lastReadMessageId"
    and new."leftAt" is not distinct from old."leftAt"
    and new."mutedAt" is not distinct from old."mutedAt"
  then
    perform public.chat_broadcast(
      new."conversationId",
      'read',
      jsonb_build_object('conversationId', new."conversationId")
    );
    return null;
  end if;

  perform public.chat_broadcast(
    new."conversationId",
    'conversation.updated',
    jsonb_build_object('conversationId', new."conversationId"),
    array[new."staffId"]
  );
  return null;
end;
$$;

-- Removes a staff member from their groups when they are set inactive.
-- Direct chats stay; sending to them is blocked in chat_send_message.
create or replace function public.chat_staff_deactivated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_conversation_id bigint;
begin
  for v_conversation_id in
    select m."conversationId"
    from public."ConversationMembers" m
    join public."Conversations" c on c.id = m."conversationId"
    where m."staffId" = new.id
      and m."leftAt" is null
      and c.kind = 'group'
  loop
    update public."ConversationMembers"
    set "leftAt" = now()
    where "conversationId" = v_conversation_id and "staffId" = new.id;

    insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
    values (v_conversation_id, null, 'system',
      public.chat_staff_name(new.id) || ' was removed (no longer active)');
  end loop;
  return null;
end;
$$;

revoke all on function public.chat_staff_deactivated() from public, anon, authenticated;

create trigger chat_staff_deactivated
after update of status on public."Staff"
for each row
when (lower(old.status) = 'active' and lower(new.status) <> 'active')
execute function public.chat_staff_deactivated();
