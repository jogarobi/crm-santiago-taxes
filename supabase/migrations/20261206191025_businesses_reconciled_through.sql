-- Phase 2e: bookkeeping board. Last month whose books are reconciled
-- (stored as the first day of that month). Null = never reconciled.
alter table public."Businesses" add column "reconciledThrough" date;
