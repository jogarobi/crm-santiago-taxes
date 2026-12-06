-- Phase 4: app-wide settings editable in /settings (owner/admin).
create table public."AppSettings" (
  key text primary key,
  value jsonb not null,
  "updatedAt" timestamptz not null default now(),
  "updatedBy" text
);
alter table public."AppSettings" enable row level security;

-- A case counts as stalled after this many days without a stage change or
-- any history entry.
insert into public."AppSettings"(key, value, "updatedBy")
values ('stalledCaseDays', '14'::jsonb, 'migration');
