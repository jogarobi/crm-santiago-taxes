-- Work items finished before the unified history existed have no history
-- entry, so they are missing from client and business History. Add one
-- "Task completed" entry per such item, dated when it was finished.
insert into public."Activities" (
  "clientId", "businessId", category, title, entity, "entityId",
  "fromStatus", "toStatus", "staffId", "createdBy", "createdAt", "occurredAt"
)
select
  t."clientId", t."businessId", 'work',
  'Task completed: ' || left(btrim(regexp_replace(t.title, '\s+', ' ', 'g')), 200),
  'task', t.id,
  null, 'Done', t."staffId", 'system', now(),
  coalesce(t."completedAt", t."updatedAt", t."createdAt")
from public."Tasks" t
where t.status = 'done'
  and t."parentTaskId" is null
  and not exists (
    select 1 from public."Activities" a
    where a.entity = 'task' and a."entityId" = t.id
      and (a."toStatus" is not null or a.title ilike 'Task completed%')
  );
