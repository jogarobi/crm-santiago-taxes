-- Compatibility for code that still writes only `content` (deployed before
-- the Phase 3 task API): fill title/details from content when title is
-- missing, the same way the tasks_redesign backfill did.
create or replace function public.tasks_fill_title()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  first_line text;
begin
  if new."title" is null or btrim(new."title") = '' then
    first_line := btrim(coalesce(substring(new.content from '^\s*([^\n]*)'), ''));
    new."title" := left(coalesce(nullif(first_line, ''), 'Untitled task'), 200);
    if new."details" is null
      and (btrim(new.content) <> first_line or length(first_line) > 200) then
      new."details" := new.content;
    end if;
  end if;
  return new;
end;
$$;

create trigger tasks_fill_title
  before insert or update on public."Tasks"
  for each row execute function public.tasks_fill_title();

revoke all on function public.tasks_fill_title() from public, anon, authenticated;
