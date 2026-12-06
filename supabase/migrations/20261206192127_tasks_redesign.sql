-- Phase 3: task redesign. Tasks.dueAt was added in 20261206190019_cases.
--
-- title/details replace the single free-text `content`. `content` is kept
-- (NOT NULL) and the API keeps it in sync, so older readers still work.

alter table public."Tasks"
  add column "title" text,
  add column "details" text,
  -- Who or what the task is waiting on. Null = not waiting.
  add column "waitingOn" text,
  add column "recurrenceFreq" text
    check ("recurrenceFreq" in ('daily', 'weekly', 'monthly', 'yearly')),
  add column "recurrenceInterval" int not null default 1
    check ("recurrenceInterval" between 1 and 365),
  -- First task of a recurring series; null for the first one itself.
  add column "parentTaskId" bigint references public."Tasks"(id) on delete set null,
  add column "completedAt" timestamptz,
  -- Staff who created the task. createdBy keeps holding the auth user id.
  add column "createdByStaffId" bigint references public."Staff"(id) on delete set null;

-- Title = first non-empty line of content (max 200 chars). Details = the
-- whole content when it is longer than the title, so nothing is lost.
update public."Tasks"
set
  "title" = left(
    coalesce(nullif(btrim(substring(content from '^\s*([^\n]*)')), ''), 'Untitled task'),
    200
  ),
  "details" = case
    when btrim(content) <> btrim(coalesce(substring(content from '^\s*([^\n]*)'), ''))
      or length(btrim(substring(content from '^\s*([^\n]*)'))) > 200
      then content
    else null
  end;

alter table public."Tasks" alter column "title" set not null;
alter table public."Tasks"
  add constraint tasks_title_check check (btrim("title") <> '');

update public."Tasks"
set "completedAt" = coalesce("updatedAt", "createdAt")
where status = 'done' and "completedAt" is null;

update public."Tasks" t
set "createdByStaffId" = s.id
from public."Staff" s
where t."createdByStaffId" is null
  and t."createdBy" ~ '^[0-9a-f-]{36}$'
  and s."userId"::text = t."createdBy";

create index if not exists tasks_staff_open_idx
  on public."Tasks" ("staffId", "dueAt") where status <> 'done';
create index if not exists tasks_creator_idx on public."Tasks" ("createdByStaffId");
