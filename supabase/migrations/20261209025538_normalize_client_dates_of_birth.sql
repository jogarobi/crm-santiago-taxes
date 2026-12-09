-- Imported dates of birth were stored as day/month/2-digit-year text
-- ("28/2/64"). Browsers read slash dates month-first, so they showed as
-- invalid or as the wrong day. Convert them to YYYY-MM-DD, reading them
-- day-first; years 00-26 are 2000s, 27-99 are 1900s.

-- Backup of the original values, so the change can be undone.
create table public."ClientDobBackup" (
  id bigint generated always as identity primary key,
  "clientId" bigint not null,
  "dateOfBirth" text not null,
  "backedUpAt" timestamptz not null default now()
);
alter table public."ClientDobBackup" enable row level security;
revoke all on table public."ClientDobBackup" from public, anon, authenticated;
comment on table public."ClientDobBackup" is
  'Original dateOfBirth text before normalize_client_dates_of_birth. Drop once verified.';

insert into public."ClientDobBackup" ("clientId", "dateOfBirth")
select id, "dateOfBirth" from public."Clients"
where "dateOfBirth" ~ '^\d{1,2}/\d{1,2}/\d{2}$';

update public."Clients" c
set "dateOfBirth" = to_char(
  make_date(
    case when split_part(c."dateOfBirth", '/', 3)::int <= 26
      then 2000 + split_part(c."dateOfBirth", '/', 3)::int
      else 1900 + split_part(c."dateOfBirth", '/', 3)::int
    end,
    split_part(c."dateOfBirth", '/', 2)::int,
    split_part(c."dateOfBirth", '/', 1)::int
  ),
  'YYYY-MM-DD'
)
where c."dateOfBirth" ~ '^\d{1,2}/\d{1,2}/\d{2}$';
