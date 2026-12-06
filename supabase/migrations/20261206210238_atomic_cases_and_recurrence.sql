-- Audit fixes (P2): make case changes and recurring tasks safe to retry.

-- One successor per series and due date. NULL parentTaskId (first task of a
-- series, or non-recurring tasks) never conflicts.
create unique index if not exists tasks_series_due_unique
  on public."Tasks" ("parentTaskId", "dueAt");

alter table public."Tasks"
  add column "previousTaskId" bigint unique references public."Tasks"(id) on delete set null;

-- Save the completion and its successor together. The prior occurrence is a
-- stable identity even if the due date is edited or was originally empty.
create function public.complete_recurring_task(
  p_task bigint,
  p_expected_updated_at timestamptz,
  p_update jsonb,
  p_next_due timestamptz
) returns bigint
language plpgsql
set search_path = ''
as $$
declare
  current_task public."Tasks"%rowtype;
  completed public."Tasks"%rowtype;
  successor bigint;
  series_root bigint;
begin
  select * into current_task from public."Tasks" where id = p_task for update;
  if not found then
    raise exception 'TASK_NOT_FOUND' using errcode = 'P0001';
  end if;
  if current_task."updatedAt" is distinct from p_expected_updated_at then
    raise exception 'TASK_CHANGED' using errcode = 'P0001';
  end if;

  completed := jsonb_populate_record(current_task, p_update);
  update public."Tasks"
  set title = completed.title,
      details = completed.details,
      content = completed.content,
      status = completed.status,
      "completedAt" = completed."completedAt",
      "staffId" = completed."staffId",
      "clientId" = completed."clientId",
      "businessId" = completed."businessId",
      "dueAt" = completed."dueAt",
      "waitingOn" = completed."waitingOn",
      "recurrenceFreq" = completed."recurrenceFreq",
      "recurrenceInterval" = completed."recurrenceInterval",
      "updatedBy" = completed."updatedBy",
      "updatedAt" = completed."updatedAt"
  where id = p_task;

  series_root := coalesce(completed."parentTaskId", p_task);
  select id into successor from public."Tasks" where "previousTaskId" = p_task;
  if found then
    return successor;
  end if;

  insert into public."Tasks" (
    "clientId", "businessId", "caseId", title, details, content, status, "staffId",
    "dueAt", "recurrenceFreq", "recurrenceInterval", "parentTaskId", "previousTaskId",
    "createdBy", "createdByStaffId", "createdAt"
  ) values (
    completed."clientId", completed."businessId", completed."caseId", completed.title,
    completed.details, completed.content, 'todo', completed."staffId",
    p_next_due, completed."recurrenceFreq", completed."recurrenceInterval", series_root,
    p_task, completed."updatedBy", completed."createdByStaffId", now()
  )
  on conflict ("parentTaskId", "dueAt") do update
    set "previousTaskId" = coalesce("Tasks"."previousTaskId", excluded."previousTaskId")
  returning id into successor;
  return successor;
end;
$$;

revoke all on function public.complete_recurring_task(bigint, timestamptz, jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.complete_recurring_task(bigint, timestamptz, jsonb, timestamptz) to service_role;

-- Creates the template tasks for a case: p_stage null = "when the case
-- opens", otherwise "when the case enters p_stage". Assignee: template staff,
-- else the case owner, else the person acting; templates with no possible
-- assignee are skipped. Returns the number of tasks created.
create or replace function public.case_template_tasks(
  p_case bigint,
  p_stage bigint,
  p_actor_uid text,
  p_actor_staff bigint
) returns int
language plpgsql
set search_path = ''
as $$
declare
  n int;
begin
  insert into public."Tasks" (
    "clientId", "businessId", "caseId", "title", "content", "status", "staffId",
    "dueAt", "createdBy", "createdByStaffId", "createdAt"
  )
  select
    c."clientId", c."businessId", c.id, left(t.title, 200), t.title, 'todo',
    coalesce(t."assignStaffId", c."staffId", p_actor_staff),
    now() + make_interval(days => t."offsetDays"),
    p_actor_uid, p_actor_staff, now()
  from public."ServiceTaskTemplates" t
  join public."Cases" c on c.id = p_case
  where t."serviceId" = c."serviceId"
    and t."stageId" is not distinct from p_stage
    and coalesce(t."assignStaffId", c."staffId", p_actor_staff) is not null
  order by t.position;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Opens a case at the service's first stage and creates its "on open" and
-- first-stage tasks in one transaction. Raises NO_STAGES if the service has
-- no stages.
create or replace function public.open_case(
  p_service bigint,
  p_client bigint,
  p_business bigint,
  p_staff bigint,
  p_next_step text,
  p_due timestamptz,
  p_actor_uid text,
  p_actor_staff bigint
) returns table (case_id bigint, tasks_created int)
language plpgsql
set search_path = ''
as $$
declare
  first_stage record;
  new_id bigint;
  created int;
begin
  select id, "isTerminal" into first_stage
  from public."ServiceStages"
  where "serviceId" = p_service
  order by position, id
  limit 1
  for share;
  if not found then
    raise exception 'NO_STAGES' using errcode = 'P0001';
  end if;

  insert into public."Cases" (
    "clientId", "businessId", "serviceId", "stageId", "staffId", "nextStep", "dueAt",
    "openedAt", "stageChangedAt", "closedAt", "createdAt", "createdBy"
  ) values (
    p_client, p_business, p_service, first_stage.id, p_staff, p_next_step, p_due,
    now(), now(), case when first_stage."isTerminal" then now() end, now(), p_actor_uid
  ) returning id into new_id;

  created := public.case_template_tasks(new_id, null, p_actor_uid, p_actor_staff)
           + public.case_template_tasks(new_id, first_stage.id, p_actor_uid, p_actor_staff);

  return query select new_id, created;
end;
$$;

-- Save the requested fields and create template tasks under the same case lock.
-- Repeating a request for its current stage leaves the template tasks alone.
create or replace function public.move_case_stage(
  p_case bigint,
  p_stage bigint,
  p_actor_uid text,
  p_actor_staff bigint,
  p_update jsonb
) returns table (moved boolean, was_closed boolean, tasks_created int, stage_name text, is_terminal boolean)
language plpgsql
set search_path = ''
as $$
declare
  c public."Cases"%rowtype;
  s public."ServiceStages"%rowtype;
  changes public."Cases"%rowtype;
begin
  select * into s from public."ServiceStages" where id = p_stage for share;
  select * into c from public."Cases" where id = p_case for update;
  if not found then
    raise exception 'CASE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if s.id is null or s."serviceId" <> c."serviceId" then
    raise exception 'STAGE_NOT_IN_SERVICE' using errcode = 'P0001';
  end if;

  changes := jsonb_populate_record(c, p_update);
  moved := c."stageId" <> p_stage;
  was_closed := c."closedAt" is not null;
  stage_name := s.name;
  is_terminal := s."isTerminal";

  update public."Cases"
  set "stageId" = p_stage,
      "stageChangedAt" = case when moved then now() else c."stageChangedAt" end,
      "closedAt" = case
        when not moved then c."closedAt"
        when s."isTerminal" then now()
      end,
      "staffId" = changes."staffId",
      "nextStep" = changes."nextStep",
      "dueAt" = changes."dueAt",
      "updatedAt" = now(),
      "updatedBy" = p_actor_uid
  where id = p_case;

  tasks_created := case when moved
    then public.case_template_tasks(p_case, p_stage, p_actor_uid, p_actor_staff)
    else 0
  end;
  return next;
end;
$$;

-- Keep final-stage edits and closure of the affected cases in one transaction.
create function public.update_case_stage_definition(
  p_service bigint,
  p_stage bigint,
  p_actor_uid text,
  p_update jsonb
) returns setof public."ServiceStages"
language plpgsql
set search_path = ''
as $$
declare
  stage_before public."ServiceStages"%rowtype;
  stage_after public."ServiceStages"%rowtype;
begin
  select * into stage_before from public."ServiceStages"
    where id = p_stage and "serviceId" = p_service for update;
  if not found then
    return;
  end if;

  stage_after := jsonb_populate_record(stage_before, p_update);
  update public."ServiceStages"
  set name = stage_after.name, "isTerminal" = stage_after."isTerminal"
  where id = p_stage;

  if stage_before."isTerminal" <> stage_after."isTerminal" then
    update public."Cases"
    set "closedAt" = case when stage_after."isTerminal" then now() end,
        "updatedAt" = now(), "updatedBy" = p_actor_uid
    where "stageId" = p_stage and ("closedAt" is not null) <> stage_after."isTerminal";
  end if;

  return next stage_after;
end;
$$;

revoke all on function public.update_case_stage_definition(bigint, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.update_case_stage_definition(bigint, bigint, text, jsonb) to service_role;

-- Server-only, like every other RPC the app calls.
revoke all on function public.case_template_tasks(bigint, bigint, text, bigint) from public, anon, authenticated;
revoke all on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) from public, anon, authenticated;
revoke all on function public.move_case_stage(bigint, bigint, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.case_template_tasks(bigint, bigint, text, bigint) to service_role;
grant execute on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) to service_role;
grant execute on function public.move_case_stage(bigint, bigint, text, bigint, jsonb) to service_role;
