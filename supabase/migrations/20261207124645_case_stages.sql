-- Per-case stages. A service's stages (caseId null) are the template every
-- case follows. "Customizing" a case copies the template stages, and their
-- stage task templates, into rows with caseId set; the case then follows its
-- own copy and later template edits no longer affect it.

alter table public."ServiceStages"
  add column "caseId" bigint references public."Cases"(id) on delete cascade;
create index service_stages_case_idx
  on public."ServiceStages" ("caseId", position) where "caseId" is not null;

alter table public."ServiceTaskTemplates"
  add column "caseId" bigint references public."Cases"(id) on delete cascade;
create index service_task_templates_case_idx
  on public."ServiceTaskTemplates" ("caseId") where "caseId" is not null;

-- Copies the service's template stages (and stage task templates) onto the
-- case and points the case at the copy of its current stage. Returns false
-- if the case already had its own stages.
create function public.customize_case_stages(
  p_case bigint,
  p_actor_uid text
) returns boolean
language plpgsql
set search_path = ''
as $$
declare
  c public."Cases"%rowtype;
  tmpl record;
  copy_id bigint;
begin
  select * into c from public."Cases" where id = p_case for update;
  if not found then
    raise exception 'CASE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if exists (select 1 from public."ServiceStages" where "caseId" = p_case) then
    return false;
  end if;

  for tmpl in
    select * from public."ServiceStages"
    where "serviceId" = c."serviceId" and "caseId" is null
    order by position, id
  loop
    insert into public."ServiceStages" (
      "serviceId", "caseId", name, position, "isTerminal", "createdBy"
    ) values (
      c."serviceId", p_case, tmpl.name, tmpl.position, tmpl."isTerminal", p_actor_uid
    ) returning id into copy_id;

    insert into public."ServiceTaskTemplates" (
      "serviceId", "caseId", "stageId", title, "offsetDays", "assignStaffId",
      position, "createdBy"
    )
    select t."serviceId", p_case, copy_id, t.title, t."offsetDays", t."assignStaffId",
           t.position, p_actor_uid
    from public."ServiceTaskTemplates" t
    where t."stageId" = tmpl.id and t."caseId" is null;

    if tmpl.id = c."stageId" then
      update public."Cases" set "stageId" = copy_id where id = p_case;
    end if;
  end loop;

  return true;
end;
$$;

-- Puts the case back on the service's template stages: the template stage
-- with the same name as its current stage, else the first one. Closure
-- follows the target stage. Deletes the case's own stages and templates.
create function public.reset_case_stages(
  p_case bigint,
  p_actor_uid text
) returns void
language plpgsql
set search_path = ''
as $$
declare
  c public."Cases"%rowtype;
  current_name text;
  target public."ServiceStages"%rowtype;
begin
  select * into c from public."Cases" where id = p_case for update;
  if not found then
    raise exception 'CASE_NOT_FOUND' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public."ServiceStages" where "caseId" = p_case) then
    return;
  end if;

  select name into current_name from public."ServiceStages" where id = c."stageId";
  select * into target from public."ServiceStages"
  where "serviceId" = c."serviceId" and "caseId" is null
  order by (lower(name) = lower(current_name)) desc, position, id
  limit 1;
  if not found then
    raise exception 'NO_STAGES' using errcode = 'P0001';
  end if;

  update public."Cases"
  set "stageId" = target.id,
      "stageChangedAt" = case when target.name = current_name then "stageChangedAt" else now() end,
      "closedAt" = case
        when target."isTerminal" then coalesce("closedAt", now())
      end,
      "updatedAt" = now(),
      "updatedBy" = p_actor_uid
  where id = p_case;

  delete from public."ServiceStages" where "caseId" = p_case;
end;
$$;

-- Template tasks: a customized case only uses its own stage templates; the
-- "on open" templates (stageId null) are always the service's.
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
    and (t."caseId" is null or t."caseId" = c.id)
    and coalesce(t."assignStaffId", c."staffId", p_actor_staff) is not null
  order by t.position;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- New cases always start on the template's first stage.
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
  where "serviceId" = p_service and "caseId" is null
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

-- A case moves within its own stages if it has them, else the template's.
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
  own_stages boolean;
begin
  select * into s from public."ServiceStages" where id = p_stage for share;
  select * into c from public."Cases" where id = p_case for update;
  if not found then
    raise exception 'CASE_NOT_FOUND' using errcode = 'P0001';
  end if;
  own_stages := exists (select 1 from public."ServiceStages" where "caseId" = p_case);
  if s.id is null
     or s."serviceId" <> c."serviceId"
     or s."caseId" is distinct from (case when own_stages then c.id end) then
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

-- Server-only, like every other RPC the app calls.
revoke all on function public.customize_case_stages(bigint, text) from public, anon, authenticated;
revoke all on function public.reset_case_stages(bigint, text) from public, anon, authenticated;
revoke all on function public.case_template_tasks(bigint, bigint, text, bigint) from public, anon, authenticated;
revoke all on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) from public, anon, authenticated;
revoke all on function public.move_case_stage(bigint, bigint, text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.customize_case_stages(bigint, text) to service_role;
grant execute on function public.reset_case_stages(bigint, text) to service_role;
grant execute on function public.case_template_tasks(bigint, bigint, text, bigint) to service_role;
grant execute on function public.open_case(bigint, bigint, bigint, bigint, text, timestamptz, text, bigint) to service_role;
grant execute on function public.move_case_stage(bigint, bigint, text, bigint, jsonb) to service_role;
