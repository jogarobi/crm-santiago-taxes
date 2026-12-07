-- Work items, step 2 of 2. Apply only after the work-items code is deployed.
--
-- 1. Copies every case into Tasks as a service work item and points its
--    history (Activities.caseId) and its tasks (Tasks.caseId) at the new item.
-- 2. Drops the case functions and per-case stages (no rows use them).
-- Cases stays as a read-only legacy table until the copy is signed off.

do $$
declare
  c record;
  new_id bigint;
begin
  for c in
    select ca.*, s."isTerminal", sv.name as service_name,
           (select st.id from public."Staff" st where st."userId" = ca."createdBy" limit 1) as creator_staff
    from public."Cases" ca
    join public."ServiceStages" s on s.id = ca."stageId"
    join public."Services" sv on sv.id = ca."serviceId"
    where not exists (
      select 1 from public."Activities" a
      where a."caseId" = ca.id and a.entity = 'task' and a.title like 'Copied from case%'
    )
  loop
    insert into public."Tasks" (
      "clientId", "businessId", "serviceId", "stageId", "stageChangedAt",
      title, details, content, status, "staffId", "dueAt", "completedAt",
      "createdBy", "createdByStaffId", "createdAt", "updatedAt", "updatedBy"
    ) values (
      c."clientId", c."businessId", c."serviceId", c."stageId", c."stageChangedAt",
      left(coalesce(c.service_name, 'Service work'), 200), c."nextStep",
      case when coalesce(btrim(c."nextStep"), '') = ''
        then coalesce(c.service_name, 'Service work')
        else coalesce(c.service_name, 'Service work') || E'\n\n' || c."nextStep" end,
      case when c."closedAt" is not null or c."isTerminal" then 'done' else 'in_progress' end,
      coalesce(c."staffId", c.creator_staff),
      c."dueAt", c."closedAt",
      c."createdBy", c.creator_staff, c."openedAt", c."updatedAt", c."updatedBy"
    ) returning id into new_id;

    update public."Activities"
    set entity = 'task', "entityId" = new_id
    where "caseId" = c.id and (entity is null or entity = 'case');

    update public."Tasks" set "parentTaskId" = new_id
    where "caseId" = c.id and id <> new_id;

    insert into public."Activities"
      ("clientId", "businessId", "caseId", category, title, entity, "entityId",
       "createdBy", "createdAt", "occurredAt", "toStatus")
    select c."clientId", c."businessId", c.id, 'system',
           'Copied from case #' || c.id, 'task', new_id, 'system', now(), now(), s.name
    from public."ServiceStages" s where s.id = c."stageId";
  end loop;
end;
$$;

drop function if exists public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint);
drop function if exists public.move_case_stage(bigint, bigint, text, bigint, jsonb);
drop function if exists public.case_template_tasks(bigint, bigint, text, bigint);
drop function if exists public.customize_case_stages(bigint, text);
drop function if exists public.reset_case_stages(bigint, text);
drop function if exists public.update_case_stage_definition(bigint, bigint, text, jsonb);

-- Recreate the work-item functions without the per-case stage filters.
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
  order by tt.position;
  get diagnostics n = row_count;
  return n;
end;
$$;

create or replace function public.start_service_item(
  p_service bigint, p_client bigint, p_business bigint, p_staff bigint,
  p_title text, p_details text, p_due timestamptz,
  p_actor_uid text, p_actor_staff bigint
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
  where "serviceId" = p_service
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

create or replace function public.move_task_stage(
  p_task bigint, p_stage bigint, p_actor_uid text, p_actor_staff bigint, p_update jsonb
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
  select * into s from public."ServiceStages" where id = p_stage for share;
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

alter table public."ServiceTaskTemplates" drop column "caseId";
alter table public."ServiceStages" drop column "caseId";

comment on table public."Cases" is
  'Legacy, read-only. Copied into Tasks as service work items (work_items_cutover). Do not write.';
