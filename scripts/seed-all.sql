-- One command for the whole test setup, in the safe order:
--   demo centers/batches/students -> test accounts -> demo data again (puts the coach on the batches) -> extra demo data
--
--   psql "<connection-string>" -f scripts/seed-all.sql
--
-- Everything has a default (organization = the only primary org, center 'Demo North', domain 'athleet.test', password
-- 'Athleet@admin'); pass -v org=... / -v domain=... / -v center=... / -v pw=... only to change them.
-- Prerequisites: the app has started once (tables exist) and the primary organization has been created.
-- Each script is its own transaction: if one fails, psql stops there and the earlier ones stay applied (they are safe to re-run).

\set ON_ERROR_STOP on
\ir _defaults.sql
\ir dummy-data.sql
\ir test-accounts.sql
\ir dummy-data.sql
\ir dummy-data-extra.sql

\echo
\echo 'Done. Sign in with <handle>@' :domain ' and the test password (owner, admin, manager, clustermanager, centermanager, coach).'
