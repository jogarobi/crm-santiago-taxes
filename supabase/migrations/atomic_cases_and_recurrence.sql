-- Audit fixes (P2): make case changes and recurring tasks safe to retry.

-- One successor per series and due date. NULL parentTaskId (first task of a
-- series, or non-recurring tasks) never conflicts.
create unique index if not exists tasks_series_due_unique
  on public."Tasks" ("parentTaskId", "dueAt");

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
  order by position
  limit 1;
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

-- Moves a case to p_stage and creates that stage's tasks in one transaction.
-- A repeat call for the stage the case is already in does nothing (returns
-- -1), so retries never duplicate tasks. Final stages close the case; any
-- other stage reopens it.
create or replace function public.move_case_stage(
  p_case bigint,
  p_stage bigint,
  p_actor_uid text,
  p_actor_staff bigint
) returns int
language plpgsql
set search_path = ''
as $$
declare
  c record;
  s record;
begin
  select * into c from public."Cases" where id = p_case for update;
  if not found then
    raise exception 'CASE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if c."stageId" = p_stage then
    return -1;
  end if;

  select id, "serviceId", "isTerminal" into s from public."ServiceStages" where id = p_stage;
  if not found or s."serviceId" <> c."serviceId" then
    raise exception 'STAGE_NOT_IN_SERVICE' using errcode = 'P0001';
  end if;

  update public."Cases"
  set "stageId" = p_stage,
      "stageChangedAt" = now(),
      "closedAt" = case when s."isTerminal" then now() end,
      "updatedAt" = now(),
      "updatedBy" = p_actor_uid
  where id = p_case;

  return public.case_template_tasks(p_case, p_stage, p_actor_uid, p_actor_staff);
end;
$$;

-- Server-only, like every other RPC the app calls.
revoke all on function public.case_template_tasks(bigint, bigint, text, bigint) from public, anon, authenticated;
revoke all on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) from public, anon, authenticated;
revoke all on function public.move_case_stage(bigint, bigint, text, bigint) from public, anon, authenticated;
grant execute on function public.case_template_tasks(bigint, bigint, text, bigint) to service_role;
grant execute on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) to service_role;
grant execute on function public.move_case_stage(bigint, bigint, text, bigint) to service_role;
