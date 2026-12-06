-- Edit tracking for history entries (needed for notes, which can be edited).
alter table public."Activities"
  add column "updatedAt" timestamptz,
  add column "updatedBy" text;

-- Carry over edit info for notes copied in unified_history.
update public."Activities" a
set "updatedAt" = n."updatedAt", "updatedBy" = n."updatedBy"
from public."Notes" n
where a.entity = 'note' and a."entityId" = n.id
  and a."updatedAt" is null and n."updatedAt" is not null;
