-- Staff chat: direct chats and groups, messages with links to CRM records,
-- Realtime notifications and 4-month retention. See docs/plans/chat.md.
--
-- Tables follow the app's model: RLS on with no policies, no grants to anon or
-- authenticated (default privileges already revoke them). The API reads and
-- writes with the service role and checks membership itself.

-- Conversations ------------------------------------------------------------

create table public."Conversations" (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('direct', 'group')),
  title text check (title is null or char_length(btrim(title)) between 1 and 100),
  -- Direct chats only: the two staff ids, sorted, e.g. '3:7'. One direct chat
  -- per pair.
  "directKey" text unique,
  "createdByStaffId" bigint references public."Staff"(id) on delete set null,
  "createdAt" timestamptz not null default now(),
  "lastMessageAt" timestamptz,
  check ((kind = 'direct') = ("directKey" is not null))
);

create table public."ConversationMembers" (
  id bigint generated always as identity primary key,
  "conversationId" bigint not null references public."Conversations"(id) on delete cascade,
  "staffId" bigint not null references public."Staff"(id) on delete cascade,
  "addedByStaffId" bigint references public."Staff"(id) on delete set null,
  "joinedAt" timestamptz not null default now(),
  "leftAt" timestamptz,
  -- No FK: the message may be purged by retention.
  "lastReadMessageId" bigint,
  "mutedAt" timestamptz,
  unique ("conversationId", "staffId")
);

create index conversation_members_staff_active_idx
  on public."ConversationMembers" ("staffId")
  where "leftAt" is null;

create table public."ChatMessages" (
  id bigint generated always as identity primary key,
  "conversationId" bigint not null references public."Conversations"(id) on delete cascade,
  "senderStaffId" bigint references public."Staff"(id) on delete set null,
  kind text not null default 'message' check (kind in ('message', 'system')),
  body text not null check (char_length(body) <= 4000),
  "createdAt" timestamptz not null default now(),
  "editedAt" timestamptz,
  "deletedAt" timestamptz
);

create index chat_messages_conversation_idx
  on public."ChatMessages" ("conversationId", id desc);
create index chat_messages_created_at_idx
  on public."ChatMessages" ("createdAt");

create table public."ChatMessageLinks" (
  id bigint generated always as identity primary key,
  "messageId" bigint not null references public."ChatMessages"(id) on delete cascade,
  "entityType" text not null
    check ("entityType" in ('client', 'business', 'task', 'activity', 'appointment')),
  "entityId" bigint not null,
  unique ("messageId", "entityType", "entityId")
);

alter table public."Conversations" enable row level security;
alter table public."ConversationMembers" enable row level security;
alter table public."ChatMessages" enable row level security;
alter table public."ChatMessageLinks" enable row level security;

-- Realtime topics -----------------------------------------------------------

-- A staff member's private topic: 'chat:user:<auth uid>'. The uid is the
-- linked userId, or the auth user with the same email (getCurrentStaff matches
-- the same way). Null when the staff member has no login.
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
  where s.id = p_staff_id;
$$;

-- Sends one event to every active member of a conversation, plus any extra
-- staff (e.g. someone who was just removed).
create or replace function public.chat_broadcast(
  p_conversation_id bigint,
  p_event text,
  p_payload jsonb,
  p_extra_staff_ids bigint[] default '{}'
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  for t in
    select distinct public.chat_staff_topic(x.staff_id)
    from (
      select m."staffId" as staff_id
      from public."ConversationMembers" m
      where m."conversationId" = p_conversation_id and m."leftAt" is null
      union
      select unnest(p_extra_staff_ids)
    ) x
  loop
    if t is not null then
      perform realtime.send(p_payload, p_event, t, true);
    end if;
  end loop;
end;
$$;

create or replace function public.chat_messages_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public."Conversations"
    set "lastMessageAt" = new."createdAt"
    where id = new."conversationId";
  end if;

  perform public.chat_broadcast(
    new."conversationId",
    case when tg_op = 'INSERT' then 'message.new' else 'message.updated' end,
    jsonb_build_object('conversationId', new."conversationId", 'messageId', new.id)
  );
  return null;
end;
$$;

create trigger chat_messages_notify
after insert or update on public."ChatMessages"
for each row execute function public.chat_messages_notify();

create or replace function public.chat_members_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  -- Only the read marker changed: tell that member's other tabs and devices.
  if tg_op = 'UPDATE'
    and new."lastReadMessageId" is distinct from old."lastReadMessageId"
    and new."leftAt" is not distinct from old."leftAt"
    and new."mutedAt" is not distinct from old."mutedAt"
  then
    t := public.chat_staff_topic(new."staffId");
    if t is not null then
      perform realtime.send(
        jsonb_build_object('conversationId', new."conversationId"),
        'read', t, true
      );
    end if;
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

create trigger chat_members_notify
after insert or update on public."ConversationMembers"
for each row execute function public.chat_members_notify();

create or replace function public.chat_conversations_notify()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.chat_broadcast(
    new.id,
    'conversation.updated',
    jsonb_build_object('conversationId', new.id)
  );
  return null;
end;
$$;

create trigger chat_conversations_notify
after update of title on public."Conversations"
for each row execute function public.chat_conversations_notify();

-- Browsers may only listen to their own topic, with a two-step (AAL2)
-- session. There is no insert policy, so they cannot broadcast.
create policy "chat: listen on own topic"
on realtime.messages
for select
to authenticated
using (
  realtime.messages.extension = 'broadcast'
  and (select realtime.topic()) = 'chat:user:' || (select auth.uid())::text
  and (select auth.jwt() ->> 'aal') = 'aal2'
);

-- App functions (service role only) ----------------------------------------

create or replace function public.chat_staff_name(p_staff_id bigint)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select btrim(s."firstName" || ' ' || s."lastName") from public."Staff" s where s.id = p_staff_id),
    'Someone'
  );
$$;

-- Inbox: the staff member's conversations, newest activity first, with the
-- last message and the number of unread messages from others.
create or replace function public.chat_inbox(p_staff_id bigint)
returns table (
  conversation_id bigint,
  kind text,
  title text,
  created_at timestamptz,
  last_message_at timestamptz,
  muted boolean,
  last_read_message_id bigint,
  unread_count int,
  last_message_id bigint,
  last_message_kind text,
  last_message_body text,
  last_message_sender_staff_id bigint,
  last_message_deleted boolean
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
    (
      select count(*)::int
      from public."ChatMessages" x
      where x."conversationId" = c.id
        and x.id > coalesce(m."lastReadMessageId", 0)
        and x."deletedAt" is null
        and x."senderStaffId" is distinct from p_staff_id
    ),
    lm.id,
    lm.kind,
    case when lm."deletedAt" is null then left(lm.body, 200) end,
    lm."senderStaffId",
    lm."deletedAt" is not null
  from public."ConversationMembers" m
  join public."Conversations" c on c.id = m."conversationId"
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

-- Finds or creates the direct chat between two staff members. Returns its id.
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

-- Creates a group with the creator and the given members. Returns its id.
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

-- Adds members to a group (or brings back people who left).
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

-- Removes a member from a group. When p_member_id = p_staff_id, they left.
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

-- Sends a message with its record links in one transaction, so the Realtime
-- event is only delivered once the links exist. Returns the message id.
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
  insert into public."ChatMessages" ("conversationId", "senderStaffId", kind, body)
  values (p_conversation_id, p_staff_id, 'message', p_body)
  returning id into v_id;

  insert into public."ChatMessageLinks" ("messageId", "entityType", "entityId")
  select distinct v_id, l->>'entityType', (l->>'entityId')::bigint
  from jsonb_array_elements(coalesce(p_links, '[]')) l;

  return v_id;
end;
$$;

revoke all on function public.chat_staff_topic(bigint) from public, anon, authenticated;
revoke all on function public.chat_broadcast(bigint, text, jsonb, bigint[]) from public, anon, authenticated;
revoke all on function public.chat_messages_notify() from public, anon, authenticated;
revoke all on function public.chat_members_notify() from public, anon, authenticated;
revoke all on function public.chat_conversations_notify() from public, anon, authenticated;
revoke all on function public.chat_staff_name(bigint) from public, anon, authenticated;
revoke all on function public.chat_inbox(bigint) from public, anon, authenticated;
revoke all on function public.chat_open_direct(bigint, bigint) from public, anon, authenticated;
revoke all on function public.chat_create_group(bigint, bigint[], text) from public, anon, authenticated;
revoke all on function public.chat_add_members(bigint, bigint, bigint[]) from public, anon, authenticated;
revoke all on function public.chat_remove_member(bigint, bigint, bigint) from public, anon, authenticated;
revoke all on function public.chat_send_message(bigint, bigint, text, jsonb) from public, anon, authenticated;

grant execute on function public.chat_staff_name(bigint) to service_role;
grant execute on function public.chat_inbox(bigint) to service_role;
grant execute on function public.chat_open_direct(bigint, bigint) to service_role;
grant execute on function public.chat_create_group(bigint, bigint[], text) to service_role;
grant execute on function public.chat_add_members(bigint, bigint, bigint[]) to service_role;
grant execute on function public.chat_remove_member(bigint, bigint, bigint) to service_role;
grant execute on function public.chat_send_message(bigint, bigint, text, jsonb) to service_role;

-- Retention: delete messages older than 4 months, daily at 08:15 UTC.
-- Their links go with them (cascade). Conversations are kept.
create extension if not exists pg_cron;

select cron.schedule(
  'chat-purge-old-messages',
  '15 8 * * *',
  $$delete from public."ChatMessages" where "createdAt" < now() - interval '4 months'$$
);
