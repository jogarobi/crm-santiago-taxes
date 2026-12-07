-- Business-name matches use matchedOn = 'name'.
alter table public."SquareCustomerMatches"
  drop constraint "SquareCustomerMatches_matchedOn_check",
  add constraint "SquareCustomerMatches_matchedOn_check"
    check ("matchedOn" in ('phone', 'email', 'both', 'name'));

-- Applies one run of the "Match Square customers" job in a single call.
-- Rows may now link a business (businessId) instead of a client.
--
-- p_rows: [{ squareCustomerId, squareName, squarePhone, squareEmail,
--            status ('linked' | 'ambiguous'), clientId, candidateClientIds,
--            matchedOn }]
--
-- Rows already decided (linked, dismissed, unlinked) are never changed, so a
-- re-run doesn't relink what a person undid. For 'linked' rows the client is
-- linked only if it still has no squareId and nobody else has this customer;
-- otherwise the row is stored as 'ambiguous' for review. Linked customers'
-- unlinked appointments are attached and each link is logged to history.
--
-- Service role only: the app calls it after checking the user is an owner.
create or replace function public.apply_square_matches(
  p_actor_uid text,
  p_actor_staff bigint,
  p_rows jsonb
)
returns table (linked int, ambiguous int, appointments_linked int)
language plpgsql
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_linked int := 0;
  v_ambiguous int := 0;
  v_appts int := 0;
begin
  create temp table _rows on commit drop as
  select *
  from jsonb_to_recordset(p_rows) as r(
    "squareCustomerId" text,
    "squareName" text,
    "squarePhone" text,
    "squareEmail" text,
    status text,
    "clientId" bigint,
    "businessId" bigint,
    "candidateClientIds" bigint[],
    "matchedOn" text
  )
  where not exists (
    select 1 from public."SquareCustomerMatches" m
    where m."squareCustomerId" = r."squareCustomerId"
      and m.status in ('linked', 'dismissed', 'unlinked')
  );

  -- Link clients that are still free.
  create temp table _done on commit drop as
  with upd as (
    update public."Clients" c
    set "squareId" = r."squareCustomerId", "updatedAt" = v_now, "updatedBy" = p_actor_uid
    from _rows r
    where r.status = 'linked'
      and r."clientId" is not null
      and c.id = r."clientId"
      and c."squareId" is null
      and not exists (
        select 1 from public."Clients" o where o."squareId" = r."squareCustomerId"
      )
      and not exists (
        select 1 from public."Businesses" o where o."squareId" = r."squareCustomerId"
      )
    returning c.id as client_id, r."squareCustomerId" as square_id
  )
  select * from upd;

  -- Link businesses that are still free.
  create temp table _done_biz on commit drop as
  with upd as (
    update public."Businesses" b
    set "squareId" = r."squareCustomerId", "updatedAt" = v_now, "updatedBy" = p_actor_uid
    from _rows r
    where r.status = 'linked'
      and r."businessId" is not null
      and b.id = r."businessId"
      and b."squareId" is null
      and not exists (
        select 1 from public."Clients" o where o."squareId" = r."squareCustomerId"
      )
      and not exists (
        select 1 from public."Businesses" o where o."squareId" = r."squareCustomerId"
      )
    returning b.id as business_id, r."squareCustomerId" as square_id
  )
  select * from upd;

  -- Links that could not be made go to review.
  update _rows r set status = 'ambiguous'
  where r.status = 'linked'
    and not exists (select 1 from _done d where d.square_id = r."squareCustomerId")
    and not exists (select 1 from _done_biz d where d.square_id = r."squareCustomerId");

  with appts as (
    update public."Appointments" a
    set "clientId" = d.client_id, "updatedAt" = v_now
    from _done d
    where a."clientSquareId" = d.square_id and a."clientId" is null
    returning a.id
  )
  select count(*) into v_appts from appts;

  insert into public."Activities"
    ("clientId", category, title, "staffId", "createdBy", "createdAt", "occurredAt")
  select d.client_id, 'system', 'Linked to Square customer (match job)',
         p_actor_staff, p_actor_uid, v_now, v_now
  from _done d;

  insert into public."Activities"
    ("businessId", category, title, "staffId", "createdBy", "createdAt", "occurredAt")
  select d.business_id, 'system', 'Linked to Square customer (match job)',
         p_actor_staff, p_actor_uid, v_now, v_now
  from _done_biz d;

  insert into public."SquareCustomerMatches" as m (
    "squareCustomerId", "squareName", "squarePhone", "squareEmail", status,
    "clientId", "businessId", "candidateClientIds", "matchedOn", "decidedBy", "decidedAt"
  )
  select r."squareCustomerId", coalesce(r."squareName", ''), r."squarePhone",
         r."squareEmail", r.status,
         case when r.status = 'linked' then r."clientId" end,
         case when r.status = 'linked' then r."businessId" end,
         coalesce(r."candidateClientIds", '{}'), r."matchedOn",
         case when r.status = 'linked' then p_actor_uid end,
         case when r.status = 'linked' then v_now end
  from _rows r
  on conflict ("squareCustomerId") do update set
    "squareName" = excluded."squareName",
    "squarePhone" = excluded."squarePhone",
    "squareEmail" = excluded."squareEmail",
    status = excluded.status,
    "clientId" = excluded."clientId",
    "businessId" = excluded."businessId",
    "candidateClientIds" = excluded."candidateClientIds",
    "matchedOn" = excluded."matchedOn",
    "decidedBy" = excluded."decidedBy",
    "decidedAt" = excluded."decidedAt"
  where m.status = 'ambiguous';

  select (select count(*) from _done) + (select count(*) from _done_biz) into v_linked;
  select count(*) into v_ambiguous from _rows where status = 'ambiguous';
  return query select v_linked, v_ambiguous, v_appts;
end;
$$;

revoke all on function public.apply_square_matches(text, bigint, jsonb) from public, anon, authenticated;
grant execute on function public.apply_square_matches(text, bigint, jsonb) to service_role;
