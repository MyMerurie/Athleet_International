-- Creates (or resets) one staff test account per role, all sharing one password.
-- Idempotent: re-running updates the same accounts. Every account gets the password Athleet@admin
-- (override with -v pw='...' if you want a different one). It is a known, weak test password: remove the accounts
-- with scripts/test-accounts-remove.sql when testing is over.
--
--   psql "<connection-string>" \
--     -v org='<primary organization name, exactly as in the app>' \
--     -v center='<an existing center/class name in that org>' \
--     -v domain='<domain for the test emails, e.g. athleet-test.example>' \
--     -f scripts/test-accounts.sql
--
-- Needs the pgcrypto extension (bcrypt). Most managed Postgres allows `create extension pgcrypto` for the DB owner.
-- Athleet@admin has no digit, so it would not pass the app's own password rule (8-72 chars, a letter and a digit) on the
-- set-password / change-password screens. Signing in only needs a non-empty password up to 72 chars, so these accounts
-- can sign in, but nobody can later "change" a password to this value through the app.
--
-- Accounts (email = <handle>@<domain>):
--   owner, admin, manager     -> head office (whole organization)
--   clustermanager            -> cluster, assigned to the center above
--   centermanager, coach      -> center roles, limited to the center above
-- Remove them again with scripts/test-accounts-remove.sql.

\set ON_ERROR_STOP on
\if :{?pw} \else \set pw 'Athleet@admin' \endif
\if :{?org} \else \echo 'Missing -v org=...' \quit \endif
\if :{?center} \else \echo 'Missing -v center=...' \quit \endif
\if :{?domain} \else \echo 'Missing -v domain=...' \quit \endif

-- Session settings carry the values into the DO block (psql variables are not expanded inside $$ ... $$).
select set_config('t.pw', :'pw', false) as s1,
       set_config('t.org', :'org', false) as s2,
       set_config('t.center', :'center', false) as s3,
       set_config('t.domain', :'domain', false) as s4 \gset

create extension if not exists pgcrypto;

begin;

do $$
declare
    v_pw      text := current_setting('t.pw');
    v_domain  text := lower(current_setting('t.domain'));
    v_org     uuid;
    v_center  uuid;
    v_hash    text;
    r         record;
    v_role    uuid;
    v_user    uuid;
    v_mem     uuid;
begin
    if length(v_pw) < 1 or length(v_pw) > 72 then
        raise exception 'Password must be 1-72 characters (bcrypt limit)';
    end if;

    select id into v_org from organization
     where parent_id is null and lower(name) = lower(current_setting('t.org'));
    if v_org is null then
        raise exception 'No primary organization named "%"', current_setting('t.org');
    end if;

    select id into v_center from center
     where organization_id = v_org and lower(name) = lower(current_setting('t.center'));
    if v_center is null then
        raise exception 'No center named "%" in that organization', current_setting('t.center');
    end if;

    -- Spring's DelegatingPasswordEncoder format; pgcrypto's $2a$ bcrypt is accepted by Spring.
    v_hash := '{bcrypt}' || crypt(v_pw, gen_salt('bf', 10));

    for r in
        select * from (values
            ('owner',          'Test', 'Owner',          'Owner'),
            ('admin',          'Test', 'Admin',          'Admin'),
            ('manager',        'Test', 'Manager',        'Manager'),
            ('clustermanager', 'Test', 'Cluster Manager','Cluster Manager'),
            ('centermanager',  'Test', 'Center Manager', 'Center Manager'),
            ('coach',          'Test', 'Coach',          'Coach')
        ) as t(handle, first_name, last_name, role_name)
    loop
        select id into v_role from role
         where organization_id = v_org and lower(name) = lower(r.role_name);
        if v_role is null then
            raise exception 'Role "%" not found in this organization (renamed or deleted?)', r.role_name;
        end if;

        select id into v_user from app_user where lower(email) = r.handle || '@' || v_domain;
        if v_user is null then
            v_user := gen_random_uuid();
            insert into app_user (id, email, password_hash, first_name, last_name, platform_admin, status,
                                  password_changed_at, version, created_at, updated_at)
            values (v_user, r.handle || '@' || v_domain, v_hash, r.first_name, r.last_name, false, 'ACTIVE',
                    now(), 0, now(), now());
        else
            update app_user
               set password_hash = v_hash, password_changed_at = now(), status = 'ACTIVE', updated_at = now()
             where id = v_user;
            -- Existing sessions are dropped so the new password is the one that works.
            delete from refresh_token where user_id = v_user;
        end if;

        select id into v_mem from membership where user_id = v_user and organization_id = v_org;
        if v_mem is null then
            v_mem := gen_random_uuid();
            insert into membership (id, user_id, organization_id, role_id, center_id, status, version, created_at, updated_at)
            values (v_mem, v_user, v_org, v_role,
                    case when r.role_name in ('Center Manager', 'Coach') then v_center end,
                    'ACTIVE', 0, now(), now());
        else
            update membership
               set role_id = v_role,
                   center_id = case when r.role_name in ('Center Manager', 'Coach') then v_center end,
                   status = 'ACTIVE', updated_at = now()
             where id = v_mem;
        end if;

        delete from membership_center where membership_id = v_mem;
        if r.role_name = 'Cluster Manager' then
            insert into membership_center (membership_id, center_id) values (v_mem, v_center);
        end if;
    end loop;
end
$$;

commit;

\echo 'Done. Test accounts:'
select u.email, ro.name as role, ro.role_type, c.name as center
  from app_user u
  join membership m on m.user_id = u.id
  join role ro on ro.id = m.role_id
  left join center c on c.id = m.center_id
 where lower(u.email) like '%@' || lower(:'domain')
   and m.organization_id = (select id from organization where parent_id is null and lower(name) = lower(:'org'))
 order by ro.name;
