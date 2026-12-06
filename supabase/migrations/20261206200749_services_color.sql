-- Phase 6: one editable color per service (Settings → Services & stages).
alter table public."Services"
  add column "color" text check ("color" ~ '^#[0-9a-f]{6}$');

-- Seed the known service families with the colors the UI already used;
-- everything else starts gray and can be changed in Settings.
update public."Services" set "color" = case
  when name ~* 'tax|itin|irs|audit' then '#5b4bc4'
  when name ~* 'real estate|lease|rental' then '#1f9d74'
  when name ~* 'notar' then '#e0663a'
  when name ~* 'transla|traduc' then '#d6487e'
  when name ~* 'bookkeep|payroll' then '#3b8fe0'
  else '#6b7280'
end
where "color" is null;
