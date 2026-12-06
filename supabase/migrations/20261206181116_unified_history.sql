-- Phase 1c: Activities becomes the single history table for clients and
-- businesses. Notes are copied in as category = 'note'. The Notes table is
-- left in place (no longer written by the app) until the copy is verified;
-- dropping it is a separate, later migration.

alter table public."Activities"
  add column "category" text not null default 'contact',
  add column "staffId" bigint references public."Staff"(id) on delete set null,
  add column "body" text,
  add column "occurredAt" timestamptz;

alter table public."Activities"
  add constraint activities_category_check
  check ("category" in ('work', 'contact', 'note', 'appointment', 'payment', 'system'));

-- Notes and system entries have no activity type.
alter table public."Activities" alter column "typeId" drop not null;

-- Backfill existing activities.
update public."Activities" a
set
  "occurredAt" = a."createdAt",
  "category" = case
    when a.entity = 'appointment'
      or t.name in ('Appointment', 'Appointment Cancelled') then 'appointment'
    else 'contact'
  end
from public."ActitityTypes" t
where t.id = a."typeId";

update public."Activities" set "occurredAt" = "createdAt" where "occurredAt" is null;

alter table public."Activities"
  alter column "occurredAt" set not null,
  alter column "occurredAt" set default now();

-- Attribute existing activities to staff: by auth user id, or by full name
-- when exactly one Staff row has that name.
update public."Activities" a
set "staffId" = s.id
from public."Staff" s
where a."staffId" is null
  and a."createdBy" ~ '^[0-9a-f-]{36}$'
  and s."userId"::text = a."createdBy";

update public."Activities" a
set "staffId" = s.id
from public."Staff" s
where a."staffId" is null
  and lower(btrim(s."firstName" || ' ' || s."lastName")) = lower(btrim(a."createdBy"))
  and (
    select count(*) from public."Staff" s2
    where lower(btrim(s2."firstName" || ' ' || s2."lastName")) = lower(btrim(a."createdBy"))
  ) = 1;

-- Copy notes. Idempotent: skips notes already copied (entity = 'note').
insert into public."Activities" (
  "clientId", "businessId", "typeId", "title", "body", "category",
  "entity", "entityId", "staffId", "createdBy", "createdAt", "occurredAt"
)
select
  n."clientId",
  n."businessId",
  null,
  'Note',
  n.content,
  'note',
  'note',
  n.id,
  (select s.id from public."Staff" s where s."userId"::text = n."createdBy" limit 1),
  n."createdBy",
  n."createdAt",
  n."createdAt"
from public."Notes" n
where not exists (
  select 1 from public."Activities" a
  where a.entity = 'note' and a."entityId" = n.id
);

create index if not exists activities_client_occurred_idx
  on public."Activities" ("clientId", "occurredAt" desc, id desc);
create index if not exists activities_business_occurred_idx
  on public."Activities" ("businessId", "occurredAt" desc, id desc);
create index if not exists activities_staff_idx
  on public."Activities" ("staffId");
