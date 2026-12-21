-- Phase 5G: the User Login Status report. Null means no sign-in since this column was added.
alter table app_user add column last_login_at timestamptz;
