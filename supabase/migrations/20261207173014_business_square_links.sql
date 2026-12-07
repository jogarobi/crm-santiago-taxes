-- Businesses can be linked to a Square customer too (many payments come from
-- businesses). One business per Square customer; a Square customer belongs to
-- a client or a business, never both (checked in the app's link helpers).
alter table public."Businesses" add column "squareId" text;

create unique index businesses_squareid_key
  on public."Businesses" ("squareId")
  where "squareId" is not null;

alter table public."SquareCustomerMatches"
  add column "businessId" bigint references public."Businesses" (id) on delete set null;
