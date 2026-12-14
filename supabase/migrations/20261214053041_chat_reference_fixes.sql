-- Staff chat, @ reference review fixes:
-- - ChatMessageLinks.source: 'attached' (paperclip, Share in chat) or
--   'inline' (an @ reference in the text). Editing replaces only inline
--   links, so an attachment survives removing the same record's @ reference.
-- - Editing recomputes the message's mentions with the same rules as send.
-- - chat_messages_page returns each link's source.

alter table public."ChatMessageLinks"
  add column source text not null default 'attached'
    check (source in ('attached', 'inline'));

alter table public."ChatMessageLinks"
  drop constraint "ChatMessageLinks_messageId_entityType_entityId_key";

alter table public."ChatMessageLinks"
  add constraint chat_message_links_unique
    unique ("messageId", "entityType", "entityId", source);

-- Mentions kept: other active members of the conversation.
create or replace function public.chat_filter_mentions(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_mentions bigint[]
)
returns bigint[]
language sql
stable
set search_path = ''
as $$
  select coalesce(array_agg(distinct m."staffId" order by m."staffId"), '{}')
  from public."ConversationMembers" m
  join public."Staff" s on s.id = m."staffId"
  where m."conversationId" = p_conversation_id
    and m."leftAt" is null
    and m."staffId" <> p_staff_id
    and lower(s.status) = 'active'
    and m."staffId" = any(coalesce(p_mentions, '{}'));
$$;

revoke all on function public.chat_filter_mentions(bigint, bigint, bigint[]) from public, anon, authenticated;
grant execute on function public.chat_filter_mentions(bigint, bigint, bigint[]) to service_role;

create or replace function public.chat_send_message(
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

  begin
    insert into public."ChatMessages"
      ("conversationId", "senderStaffId", kind, body, "clientKey", "mentionedStaffIds")
    values (
      p_conversation_id, p_staff_id, 'message', p_body, p_client_key,
      public.chat_filter_mentions(p_conversation_id, p_staff_id, p_mentions)
    )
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

  insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId", source)
  select distinct v_id, l->>'entityType', (l->>'entityId')::bigint,
    coalesce(l->>'source', 'attached')
  from jsonb_array_elements(coalesce(p_links, '[]')) l;

  update public."ConversationMembers"
  set "lastReadMessageId" = v_id
  where "conversationId" = p_conversation_id
    and "staffId" = p_staff_id
    and ("lastReadMessageId" is null or "lastReadMessageId" < v_id);

  return v_id;
end;
$$;

drop function public.chat_edit_message(bigint, bigint, text, jsonb);

-- Edits a message within 15 minutes. With p_inline_links, the message's
-- inline (@) links are replaced; attached links are kept. With p_mentions,
-- mentions are recomputed with the same rules as send.
create function public.chat_edit_message(
  p_message_id bigint,
  p_staff_id bigint,
  p_body text,
  p_inline_links jsonb default null,
  p_mentions bigint[] default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_conversation_id bigint;
begin
  perform public.chat_lock_own_message(p_message_id, p_staff_id);

  select "conversationId" into v_conversation_id
  from public."ChatMessages" where id = p_message_id;

  if (select "createdAt" from public."ChatMessages" where id = p_message_id)
       < now() - interval '15 minutes' then
    raise exception 'chat: messages can only be edited for 15 minutes' using errcode = 'CH001';
  end if;

  if p_inline_links is not null then
    delete from public."ChatMessageLinks"
    where "messageId" = p_message_id and source = 'inline';
    insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId", source)
    select distinct p_message_id, l->>'entityType', (l->>'entityId')::bigint, 'inline'
    from jsonb_array_elements(p_inline_links) l;
  end if;

  update public."ChatMessages"
  set body = p_body,
      "editedAt" = now(),
      "mentionedStaffIds" = case
        when p_mentions is null then "mentionedStaffIds"
        else public.chat_filter_mentions(v_conversation_id, p_staff_id, p_mentions)
      end
  where id = p_message_id;
end;
$$;

revoke all on function public.chat_edit_message(bigint, bigint, text, jsonb, bigint[]) from public, anon, authenticated;
grant execute on function public.chat_edit_message(bigint, bigint, text, jsonb, bigint[]) to service_role;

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
          jsonb_build_object(
            'entityType', l."entityType",
            'entityId', l."entityId",
            'source', l.source
          )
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
