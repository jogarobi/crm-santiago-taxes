-- Staff chat, phase 2 review fixes:
-- - A client key reused in another conversation is rejected (CH003) instead
--   of returning the other conversation's message; a concurrent duplicate
--   insert resolves to the first message.
-- - Adding people locks their Staff rows (before the conversation, the same
--   order the deactivation trigger uses) and rechecks they are active, so a
--   deactivation can't slip past a concurrent add.

-- Locks the given staff rows in id order and fails unless all are active.
create or replace function public.chat_lock_active_staff(p_staff_ids bigint[])
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform 1
  from public."Staff"
  where id = any(p_staff_ids)
  order by id
  for share;

  if exists (
    select 1
    from unnest(p_staff_ids) x(id)
    left join public."Staff" s on s.id = x.id
    where s.id is null or lower(s.status) <> 'active'
  ) then
    raise exception 'chat: only active staff can be added' using errcode = '22023';
  end if;
end;
$$;

revoke all on function public.chat_lock_active_staff(bigint[]) from public, anon, authenticated;
grant execute on function public.chat_lock_active_staff(bigint[]) to service_role;

create or replace function public.chat_open_direct(p_staff_id bigint, p_other_staff_id bigint)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_key text := least(p_staff_id, p_other_staff_id) || ':' || greatest(p_staff_id, p_other_staff_id);
  v_id bigint;
begin
  if p_staff_id = p_other_staff_id then
    raise exception 'chat: cannot open a direct chat with yourself' using errcode = '22023';
  end if;

  -- An existing direct chat opens even if the other person is now inactive
  -- (it is read-only); a new one needs both people active.
  select id into v_id from public."Conversations" where "directKey" = v_key;
  if v_id is not null then
    return v_id;
  end if;

  perform public.chat_lock_active_staff(array[p_staff_id, p_other_staff_id]);

  insert into public."Conversations" (kind, "directKey", "createdByStaffId")
  values ('direct', v_key, p_staff_id)
  on conflict ("directKey") do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public."Conversations" where "directKey" = v_key;
  end if;

  insert into public."ConversationMembers" ("conversationId", "staffId", "addedByStaffId")
  values (v_id, p_staff_id, p_staff_id), (v_id, p_other_staff_id, p_staff_id)
  on conflict ("conversationId", "staffId") do nothing;

  return v_id;
end;
$$;

create or replace function public.chat_create_group(
  p_staff_id bigint,
  p_member_ids bigint[],
  p_title text
)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
begin
  perform public.chat_lock_active_staff(array[p_staff_id] || p_member_ids);

  insert into public."Conversations" (kind, title, "createdByStaffId")
  values ('group', btrim(p_title), p_staff_id)
  returning id into v_id;

  insert into public."ConversationMembers" ("conversationId", "staffId", "addedByStaffId")
  select v_id, x.id, p_staff_id
  from (select distinct unnest(array[p_staff_id] || p_member_ids) as id) x;

  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
  values (v_id, p_staff_id, 'system',
    public.chat_staff_name(p_staff_id) || ' created the group "' || btrim(p_title) || '"');

  return v_id;
end;
$$;

create or replace function public.chat_add_members(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_member_ids bigint[]
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_added bigint[];
begin
  -- Staff rows first, then the conversation (same order as deactivation).
  perform public.chat_lock_active_staff(p_member_ids);

  if public.chat_assert_member(p_conversation_id, p_staff_id) <> 'group' then
    raise exception 'chat: people can only be added to groups' using errcode = '22023';
  end if;

  with upserted as (
    insert into public."ConversationMembers" ("conversationId", "staffId", "addedByStaffId")
    select p_conversation_id, x.id, p_staff_id
    from (select distinct unnest(p_member_ids) as id) x
    on conflict ("conversationId", "staffId") do update
      set "leftAt" = null,
          "joinedAt" = now(),
          "addedByStaffId" = excluded."addedByStaffId"
      where public."ConversationMembers"."leftAt" is not null
    returning "staffId"
  )
  select array_agg("staffId") into v_added from upserted;

  if v_added is not null then
    insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
    values (p_conversation_id, p_staff_id, 'system',
      public.chat_staff_name(p_staff_id) || ' added ' ||
      (select string_agg(public.chat_staff_name(a), ', ' order by a) from unnest(v_added) a));
  end if;
end;
$$;

create or replace function public.chat_send_message(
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
    insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body, "clientKey")
    values (p_conversation_id, p_staff_id, 'message', p_body, p_client_key)
    returning id into v_id;
  exception when unique_violation then
    -- The same key committed in parallel (only possible across conversations,
    -- since sends in one conversation are serialized).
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
