-- SECURITY: the "Enable read access for all users" policy let the public
-- anon key read every row of Clients (names, DOB, SSN last 4, addresses).
-- The app never reads data with the anon/authenticated roles: every query
-- goes through API routes using the service role. So:
--   1. drop the policy;
--   2. revoke table access from anon and authenticated entirely (RLS with
--      no policies already denies them; this is a second layer);
--   3. make tables created later start with no access for those roles.
drop policy if exists "Enable read access for all users" on public."Clients";

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
