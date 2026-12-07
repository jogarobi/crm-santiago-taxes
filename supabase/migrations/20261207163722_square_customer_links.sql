-- Square customer links.
--
-- 1. One CRM client per Square customer.
-- 2. SquareCustomerMatches records what the owner's "Match Square customers"
--    job decided for each Square customer, so links can be reviewed and undone
--    and re-runs never relink something a person undid or dismissed.
create unique index clients_squareid_key
  on public."Clients" ("squareId")
  where "squareId" is not null;

create table public."SquareCustomerMatches" (
  id bigint generated always as identity primary key,
  "squareCustomerId" text not null unique,
  "squareName" text not null default '',
  "squarePhone" text,
  "squareEmail" text,
  status text not null
    check (status in ('linked', 'ambiguous', 'dismissed', 'unlinked')),
  "clientId" bigint references public."Clients" (id) on delete set null,
  "candidateClientIds" bigint[] not null default '{}',
  "matchedOn" text check ("matchedOn" in ('phone', 'email', 'both')),
  "createdAt" timestamptz not null default now(),
  "decidedBy" text,
  "decidedAt" timestamptz
);

create index square_customer_matches_status_idx
  on public."SquareCustomerMatches" (status, id);

alter table public."SquareCustomerMatches" enable row level security;
revoke all on public."SquareCustomerMatches" from anon, authenticated;
