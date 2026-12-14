-- Staff chat: check membership inside the write functions, so a member
-- removed between the API's check and the write can't still act. Adds
-- atomic rename, edit and delete functions.
--
-- Not-a-member / not-found raises SQLSTATE P0002; wrong kind (e.g. adding
-- people to a direct chat) raises 22023. The API maps them to 404 and 400.

-- Locks the caller's active membership row and returns the conversation kind.
create or replace function public.chat_assert_member(p_conversation_id bigint, p_staff_id bigint)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_kind text;
begin
  select c.kind into v_kind
  from public."ConversationMembers" m
  join public."Conversations" c on c.id = m."conversationId"
  where m."conversationId" = p_conversation_id
    and m."staffId" = p_staff_id
    and m."leftAt" is null
  for share of m;

  if v_kind is null then
    raise exception 'chat: not a member' using errcode = 'P0002';
  end if;
  return v_kind;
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

create or replace function public.chat_remove_member(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_member_id bigint
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if public.chat_assert_member(p_conversation_id, p_staff_id) <> 'group' then
    raise exception 'chat: only groups have members to remove' using errcode = '22023';
  end if;

  update public."ConversationMembers"
  set "leftAt" = now()
  where "conversationId" = p_conversation_id
    and "staffId" = p_member_id
    and "leftAt" is null;

  if not found then
    return false;
  end if;

  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
  values (p_conversation_id, p_staff_id, 'system',
    case when p_member_id = p_staff_id
      then public.chat_staff_name(p_staff_id) || ' left'
      else public.chat_staff_name(p_staff_id) || ' removed ' || public.chat_staff_name(p_member_id)
    end);
  return true;
end;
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

  return v_id;
end;
$$;

-- Renames a group. Returns false when the title is unchanged.
create or replace function public.chat_rename_group(
  p_conversation_id bigint,
  p_staff_id bigint,
  p_title text
)
returns boolean
language plpgsql
set search_path = ''
as $$
begin
  if public.chat_assert_member(p_conversation_id, p_staff_id) <> 'group' then
    raise exception 'chat: only groups can be renamed' using errcode = '22023';
  end if;

  update public."Conversations"
  set title = btrim(p_title)
  where id = p_conversation_id
    and title is distinct from btrim(p_title);

  if not found then
    return false;
  end if;

  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
  values (p_conversation_id, p_staff_id, 'system',
    public.chat_staff_name(p_staff_id) || ' renamed the group to "' || btrim(p_title) || '"');
  return true;
end;
$$;

-- Locks the caller's own, not-deleted message in a conversation they still
-- belong to. Raises P0002 otherwise.
create or replace function public.chat_lock_own_message(p_message_id bigint, p_staff_id bigint)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_conversation_id bigint;
begin
  select "conversationId" into v_conversation_id
  from public."ChatMessages"
  where id = p_message_id
    and "senderStaffId" = p_staff_id
    and kind = 'message'
    and "deletedAt" is null
  for update;

  if v_conversation_id is null then
    raise exception 'chat: message not found' using errcode = 'P0002';
  end if;
  perform public.chat_assert_member(v_conversation_id, p_staff_id);
end;
$$;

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
  update public."ChatMessages"
  set body = p_body, "editedAt" = now()
  where id = p_message_id;
end;
$$;

-- Deletes a message: removes its text and links in one transaction. The row
-- stays so the thread shows "Message deleted".
create or replace function public.chat_delete_message(p_message_id bigint, p_staff_id bigint)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.chat_lock_own_message(p_message_id, p_staff_id);
  delete from public."ChatMessageLinks" where "messageId" = p_message_id;
  update public."ChatMessages"
  set body = '', "deletedAt" = now()
  where id = p_message_id;
end;
$$;

revoke all on function public.chat_assert_member(bigint, bigint) from public, anon, authenticated;
revoke all on function public.chat_rename_group(bigint, bigint, text) from public, anon, authenticated;
revoke all on function public.chat_lock_own_message(bigint, bigint) from public, anon, authenticated;
revoke all on function public.chat_edit_message(bigint, bigint, text) from public, anon, authenticated;
revoke all on function public.chat_delete_message(bigint, bigint) from public, anon, authenticated;

grant execute on function public.chat_assert_member(bigint, bigint) to service_role;
grant execute on function public.chat_rename_group(bigint, bigint, text) to service_role;
grant execute on function public.chat_lock_own_message(bigint, bigint) to service_role;
grant execute on function public.chat_edit_message(bigint, bigint, text) to service_role;
grant execute on function public.chat_delete_message(bigint, bigint) to service_role;
