-- Global search for the Ctrl+K palette. Returns up to max_results clients and
-- up to max_results businesses matching q, best matches first.
--
-- Clients match when every word of q appears in their full name (any order),
-- on SSN last 4 (when q is exactly 4 digits), phone (digits only, 5+ digits,
-- leading US 1 ignored) and email.
-- Businesses match when every word appears in the name, or on EIN digits
-- (4+ digits).
--
-- Only the service role may call it: the app calls it from /api/search after
-- checking permissions. Revoked from anon/authenticated so it is not reachable
-- through the public REST API.
create or replace function public.search_crm(q text, max_results int default 8)
returns table (
  kind text,
  id bigint,
  client_id bigint,
  name text,
  detail text,
  flag text,
  phone text,
  email text,
  rank int
)
language sql
stable
set search_path = ''
as $$
  with input as (
    select
      btrim(q) as term,
      -- LIKE pattern with the user's metacharacters escaped.
      replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_') as lit,
      -- The escaped pattern split into words.
      regexp_split_to_array(
        replace(replace(replace(btrim(q), '\', '\\'), '%', '\%'), '_', '\_'),
        '\s+'
      ) as words,
      case
        when length(regexp_replace(q, '\D', '', 'g')) = 11
          and left(regexp_replace(q, '\D', '', 'g'), 1) = '1'
          then substr(regexp_replace(q, '\D', '', 'g'), 2)
        else regexp_replace(q, '\D', '', 'g')
      end as digits,
      btrim(q) ~ '^\d{4}$' as is_last4
  ),
  phone_match as (
    select distinct c."clientId" as client_id
    from public."Contacts" c, input i
    where length(i.digits) >= 5
      and c."clientId" is not null
      and c."contactType" ilike '%phone%'
      and regexp_replace(c."contactValue", '\D', '', 'g') like '%' || i.digits || '%'
  ),
  email_match as (
    select distinct c."clientId" as client_id
    from public."Contacts" c, input i
    where length(i.term) >= 3
      and c."clientId" is not null
      and c."contactType" ilike '%email%'
      and c."contactValue" ilike '%' || i.lit || '%'
  ),
  client_hits as (
    select
      cl.id,
      cl."firstName" || ' ' || cl."lastName" as full_name,
      cl."ssnLastFour",
      cl.flag,
      case
        when i.is_last4 and cl."ssnLastFour" = i.term then 0
        when cl.id in (select client_id from phone_match) then 0
        when (cl."firstName" || ' ' || cl."lastName") ilike i.lit || '%'
          or (cl."lastName" || ' ' || cl."firstName") ilike i.lit || '%' then 1
        else 2
      end as rank
    from public."Clients" cl, input i
    where length(i.term) >= 2
      and (
        not exists (
          select 1 from unnest(i.words) w
          where (cl."firstName" || ' ' || cl."lastName") not ilike '%' || w || '%'
        )
        or (i.is_last4 and cl."ssnLastFour" = i.term)
        or cl.id in (select client_id from phone_match)
        or cl.id in (select client_id from email_match)
      )
    order by rank, full_name
    limit max_results
  ),
  business_hits as (
    select
      b.id,
      b.name,
      b.ein,
      case
        when length(i.digits) >= 4
          and regexp_replace(b.ein, '\D', '', 'g') like '%' || i.digits || '%' then 0
        when b.name ilike i.lit || '%' then 1
        else 2
      end as rank
    from public."Businesses" b, input i
    where length(i.term) >= 2
      and (
        not exists (
          select 1 from unnest(i.words) w
          where b.name not ilike '%' || w || '%'
        )
        or (
          length(i.digits) >= 4
          and i.term ~ '^[\d\s-]+$'
          and regexp_replace(b.ein, '\D', '', 'g') like '%' || i.digits || '%'
        )
      )
    order by rank, b.name
    limit max_results
  )
  select
    'client'::text,
    h.id,
    h.id,
    h.full_name,
    h."ssnLastFour",
    h.flag,
    (
      select c."contactValue" from public."Contacts" c
      where c."clientId" = h.id and c."contactType" ilike '%phone%'
      order by c."createdAt" desc limit 1
    ),
    (
      select c."contactValue" from public."Contacts" c
      where c."clientId" = h.id and c."contactType" ilike '%email%'
      order by c."createdAt" desc limit 1
    ),
    h.rank
  from client_hits h
  union all
  select
    'business'::text,
    h.id,
    (
      select cb."clientId" from public."ClientBusiness" cb
      where cb."businessId" = h.id order by cb.id limit 1
    ),
    h.name,
    right(h.ein, 4),
    null,
    null,
    null,
    h.rank
  from business_hits h;
$$;

revoke all on function public.search_crm(text, int) from public, anon, authenticated;
grant execute on function public.search_crm(text, int) to service_role;
