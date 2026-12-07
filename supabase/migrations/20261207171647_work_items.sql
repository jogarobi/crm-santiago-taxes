-- Work items, step 1 of 2 (additive; safe while the old code still runs).
--
-- Tasks absorb Cases: a task linked to a service moves through that
-- service's stages. Activities.fromStatus/toStatus record every status or
-- stage change. Step 2 (work_items_cutover) copies the remaining cases and
-- drops the case functions once the new code is deployed.

alter table public."Tasks"
  add column "serviceId" bigint references public."Services" (id),
  add column "stageId" bigint references public."ServiceStages" (id),
  add column "stageChangedAt" timestamptz,
  add constraint tasks_stage_needs_service
    check ("stageId" is null or "serviceId" is not null);

create index tasks_open_service_stage_idx
  on public."Tasks" ("serviceId", "stageId")
  where "completedAt" is null;

alter table public."Activities"
  add column "fromStatus" text,
  add column "toStatus" text;

-- Sub-items for a work item entering a stage (p_stage null = "on start"
-- templates). Due in offsetDays; assigned to the template's staff, else the
-- item's assignee.
create or replace function public.task_stage_subitems(
  p_task bigint, p_stage bigint, p_actor_uid text, p_actor_staff bigint
)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n int;
begin
  insert into public."Tasks" (
    "clientId", "businessId", "parentTaskId", title, content, status, "staffId",
    "dueAt", "createdBy", "createdByStaffId", "createdAt"
  )
  select
    t."clientId", t."businessId", t.id, left(tt.title, 200), tt.title, 'todo',
    coalesce(tt."assignStaffId", t."staffId"),
    now() + make_interval(days => tt."offsetDays"),
    p_actor_uid, p_actor_staff, now()
  from public."ServiceTaskTemplates" tt
  join public."Tasks" t on t.id = p_task
  where tt."serviceId" = t."serviceId"
    and tt."stageId" is not distinct from p_stage
    and tt."caseId" is null
  order by tt.position;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Creates a work item for a service at its first stage, with the "on start"
-- and first-stage sub-items.
create or replace function public.start_service_item(
  p_service bigint,
  p_client bigint,
  p_business bigint,
  p_staff bigint,
  p_title text,
  p_details text,
  p_due timestamptz,
  p_actor_uid text,
  p_actor_staff bigint
)
returns table (task_id bigint, stage_name text, subitems integer)
language plpgsql
set search_path = ''
as $$
declare
  first_stage record;
  new_id bigint;
  assignee bigint := coalesce(p_staff, p_actor_staff);
  created int;
begin
  select id, name, "isTerminal" into first_stage
  from public."ServiceStages"
  where "serviceId" = p_service and "caseId" is null
  order by position, id
  limit 1
  for share;
  if not found then
    raise exception 'NO_STAGES' using errcode = 'P0001';
  end if;
  if assignee is null then
    raise exception 'NO_ASSIGNEE' using errcode = 'P0001';
  end if;

  insert into public."Tasks" (
    "clientId", "businessId", "serviceId", "stageId", "stageChangedAt",
    title, details, content, status, "staffId", "dueAt", "completedAt",
    "createdBy", "createdByStaffId", "createdAt"
  ) values (
    p_client, p_business, p_service, first_stage.id, now(),
    left(p_title, 200), p_details,
    case when coalesce(btrim(p_details), '') = '' or btrim(p_details) = btrim(p_title)
      then p_title else p_title || E'\n\n' || p_details end,
    case when first_stage."isTerminal" then 'done' else 'in_progress' end,
    assignee, p_due,
    case when first_stage."isTerminal" then now() end,
    p_actor_uid, p_actor_staff, now()
  ) returning id into new_id;

  created := public.task_stage_subitems(new_id, null, p_actor_uid, p_actor_staff)
           + public.task_stage_subitems(new_id, first_stage.id, p_actor_uid, p_actor_staff);

  return query select new_id, first_stage.name::text, created;
end;
$$;

-- Moves a work item to a stage. A general item (no service) is linked to the
-- stage's service. A terminal stage completes the item; leaving one reopens
-- it. p_update may also set staffId, details, dueAt. Creates the new stage's
-- sub-items when the stage changes.
create or replace function public.move_task_stage(
  p_task bigint,
  p_stage bigint,
  p_actor_uid text,
  p_actor_staff bigint,
  p_update jsonb
)
returns table (
  moved boolean, from_stage text, to_stage text, is_terminal boolean, subitems integer
)
language plpgsql
set search_path = ''
as $$
declare
  t public."Tasks"%rowtype;
  s public."ServiceStages"%rowtype;
  changes public."Tasks"%rowtype;
begin
  select * into s from public."ServiceStages" where id = p_stage and "caseId" is null for share;
  select * into t from public."Tasks" where id = p_task for update;
  if not found then
    raise exception 'TASK_NOT_FOUND' using errcode = 'P0001';
  end if;
  if s.id is null or (t."serviceId" is not null and s."serviceId" <> t."serviceId") then
    raise exception 'STAGE_NOT_IN_SERVICE' using errcode = 'P0001';
  end if;

  select name into from_stage from public."ServiceStages" where id = t."stageId";
  changes := jsonb_populate_record(t, coalesce(p_update, '{}'::jsonb));
  moved := t."stageId" is distinct from p_stage;
  to_stage := s.name;
  is_terminal := s."isTerminal";

  update public."Tasks"
  set "serviceId" = s."serviceId",
      "stageId" = p_stage,
      "stageChangedAt" = case when moved then now() else t."stageChangedAt" end,
      status = case when s."isTerminal" then 'done' else 'in_progress' end,
      "completedAt" = case
        when not s."isTerminal" then null
        when moved or t."completedAt" is null then now()
        else t."completedAt"
      end,
      "waitingOn" = case when s."isTerminal" then null else t."waitingOn" end,
      "staffId" = changes."staffId",
      details = changes.details,
      "dueAt" = changes."dueAt",
      "updatedAt" = now(),
      "updatedBy" = p_actor_uid
  where id = p_task;

  subitems := case when moved
    then public.task_stage_subitems(p_task, p_stage, p_actor_uid, p_actor_staff)
    else 0
  end;
  return next;
end;
$$;

-- Renames a service stage or flips its final flag. Work items sitting in a
-- stage that becomes (or stops being) final are completed (or reopened).
create or replace function public.update_service_stage(
  p_service bigint, p_stage bigint, p_actor_uid text, p_update jsonb
)
returns setof public."ServiceStages"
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
    update public."Tasks"
    set status = case when stage_after."isTerminal" then 'done' else 'in_progress' end,
        "completedAt" = case when stage_after."isTerminal" then now() end,
        "updatedAt" = now(), "updatedBy" = p_actor_uid
    where "stageId" = p_stage;
  end if;

  return next stage_after;
end;
$$;

revoke all on function public.task_stage_subitems(bigint, bigint, text, bigint) from public, anon, authenticated;
revoke all on function public.start_service_item(bigint, bigint, bigint, bigint, text, text, timestamptz, text, bigint) from public, anon, authenticated;
revoke all on function public.move_task_stage(bigint, bigint, text, bigint, jsonb) from public, anon, authenticated;
revoke all on function public.update_service_stage(bigint, bigint, text, jsonb) from public, anon, authenticated;
grant execute on function public.task_stage_subitems(bigint, bigint, text, bigint) to service_role;
grant execute on function public.start_service_item(bigint, bigint, bigint, bigint, text, text, timestamptz, text, bigint) to service_role;
grant execute on function public.move_task_stage(bigint, bigint, text, bigint, jsonb) to service_role;
grant execute on function public.update_service_stage(bigint, bigint, text, jsonb) to service_role;
