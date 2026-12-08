-- Work items can link a service without stages. When such an item repeats,
-- its next occurrence keeps the service (never the stage).
create or replace function public.complete_recurring_task(
  p_task bigint, p_expected_updated_at timestamptz, p_update jsonb, p_next_due timestamptz
)
returns bigint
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
      "serviceId" = completed."serviceId",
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
    "clientId", "businessId", "caseId", "serviceId", title, details, content, status,
    "staffId", "dueAt", "recurrenceFreq", "recurrenceInterval", "parentTaskId",
    "previousTaskId", "createdBy", "createdByStaffId", "createdAt"
  ) values (
    completed."clientId", completed."businessId", completed."caseId",
    case when completed."stageId" is null then completed."serviceId" end,
    completed.title, completed.details, completed.content, 'todo', completed."staffId",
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
