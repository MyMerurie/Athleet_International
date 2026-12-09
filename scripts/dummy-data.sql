-- Fills an organization with demo data so the screens have something to show:
--   3 centers ("Demo North / South / East"), 2 batches each (with weekly schedule),
--   8 students per center (24 in all: mostly Active, one Inactive and one Submitted per center), each with a parent contact.
-- Idempotent: re-running adds nothing that is already there (centers by name, batches by name, students by email).
-- Does not create staff accounts. If an account `coach@<domain>` exists (see test-accounts.sql), it is put on the
-- batches of its own center, so run this again after test-accounts.sql if you pass -v domain=...
--
--   psql "<connection-string>" \
--     -v org='<primary organization name, exactly as in the app>' \
--     [-v domain='<test email domain used by test-accounts.sql>'] \
--     -f scripts/dummy-data.sql
--
-- Suggested order: dummy-data.sql -> test-accounts.sql (-v center='Demo North') -> dummy-data.sql again (coach on batches).
-- Remove it again with scripts/dummy-data-remove.sql. Everything demo is marked by the names/emails below.

\set ON_ERROR_STOP on
-- org / domain fall back to test defaults (see _defaults.sql); pass -v to override.
\ir _defaults.sql

select set_config('t.org', :'org', false) as s1, set_config('t.domain', :'domain', false) as s2 \gset

begin;

do $$
declare
    v_org      uuid;
    v_domain   text := lower(current_setting('t.domain'));
    v_coach    uuid;
    v_center   uuid;
    v_batch    uuid;
    v_batch1   uuid;
    v_batch2   uuid;
    v_student  uuid;
    c          record;
    b          record;
    s          int;
    n          int;
    v_status   text;
    v_firsts   text[] := array['Aarav','Vivaan','Aditya','Arjun','Reyansh','Krish','Ishaan','Kabir',
                               'Ananya','Diya','Saanvi','Myra','Aadhya','Kiara','Navya','Riya',
                               'Rohan','Dev','Neel','Yash','Meera','Tara','Isha','Zoya'];
    v_lasts    text[] := array['Sharma','Iyer','Nair','Reddy','Gupta','Das','Khan','Patel','Menon','Rao','Singh','Joshi'];
    v_blood    text[] := array['O+','A+','B+','AB+','O-','A-'];
    v_email    text;
    v_first    text;
    v_last     text;
    v_age      int;
begin
    select id into v_org from organization
     where parent_id is null and lower(name) = lower(current_setting('t.org'));
    if v_org is null then
        raise exception 'No primary organization named "%"', current_setting('t.org');
    end if;

    if v_domain <> '' then
        select id into v_coach from app_user where lower(email) = 'coach@' || v_domain;
    end if;

    -- Centers
    for c in
        select * from (values
            (1, 'Demo North', 'DEMO-N', 'Bengaluru', 'Karnataka', 12.971600, 77.594600),
            (2, 'Demo South', 'DEMO-S', 'Chennai',   'Tamil Nadu', 13.082700, 80.270700),
            (3, 'Demo East',  'DEMO-E', 'Kolkata',   'West Bengal', 22.572600, 88.363900)
        ) as t(idx, name, code, city, state, lat, lng)
    loop
        select id into v_center from center where organization_id = v_org and lower(name) = lower(c.name);
        if v_center is null then
            v_center := gen_random_uuid();
            insert into center (id, version, created_at, updated_at, organization_id, name, code, contact_name, contact_phone,
                                sport, facility_type, facility_count, status, country, state, city, address1, zipcode,
                                latitude, longitude)
            values (v_center, 0, now(), now(), v_org, c.name, c.code, 'Demo Contact', '9800000000',
                    'Football', 'Ground', 1, 'ACTIVE', 'India', c.state, c.city, 'Demo Sports Ground', '560001',
                    c.lat, c.lng);
        end if;

        -- Batches: a morning and an evening one
        v_batch1 := null; v_batch2 := null;
        for b in
            select * from (values (1, 'U12 Morning'), (2, 'U16 Evening')) as t(idx, name)
        loop
            select id into v_batch from batch where center_id = v_center and lower(name) = lower(b.name);
            if v_batch is null then
                v_batch := gen_random_uuid();
                insert into batch (id, version, created_at, updated_at, organization_id, center_id, name, start_date, end_date,
                                   capacity, status, description)
                values (v_batch, 0, now(), now(), v_org, v_center, b.name, current_date - 60, null, 25, 'ACTIVE',
                        'Demo batch (seed data)');
                if b.idx = 1 then
                    insert into batch_schedule (batch_id, day_of_week, start_time, end_time)
                    values (v_batch, 'MONDAY', '06:00', '07:30'), (v_batch, 'WEDNESDAY', '06:00', '07:30'),
                           (v_batch, 'FRIDAY', '06:00', '07:30');
                else
                    insert into batch_schedule (batch_id, day_of_week, start_time, end_time)
                    values (v_batch, 'TUESDAY', '17:00', '18:30'), (v_batch, 'THURSDAY', '17:00', '18:30'),
                           (v_batch, 'SATURDAY', '17:00', '18:30');
                end if;
            end if;
            if b.idx = 1 then v_batch1 := v_batch; else v_batch2 := v_batch; end if;

            -- The test coach works the batches of the center they belong to.
            if v_coach is not null and exists (
                select 1 from membership m
                 where m.user_id = v_coach and m.organization_id = v_org and m.center_id = v_center and m.status = 'ACTIVE') then
                insert into batch_coach (batch_id, user_id) values (v_batch, v_coach) on conflict do nothing;
            end if;
        end loop;

        -- Students: 8 per center
        for s in 1..8 loop
            n := (c.idx - 1) * 8 + s;
            v_first := v_firsts[n];
            v_last  := v_lasts[((n - 1) % array_length(v_lasts, 1)) + 1];
            v_email := 'demo.student.' || n || '@example.test';
            v_status := case when s = 8 then 'SUBMITTED' when s = 7 then 'INACTIVE' else 'ACTIVE' end;
            v_age := 9 + (n % 8);   -- 9 to 16 years

            select id into v_student from student where organization_id = v_org and lower(email) = v_email;
            if v_student is null then
                v_student := gen_random_uuid();
                insert into student (id, version, created_at, updated_at, organization_id, student_no, center_id,
                                     first_name, last_name, email, gender, date_of_birth, country_code, mobile,
                                     blood_group, country, state, city, address, school_name, grade, dominant_side, status)
                values (v_student, 0, now(), now(), v_org, nextval('student_no_seq'), v_center,
                        v_first, v_last, v_email,
                        case when n between 9 and 16 or n >= 21 then 'FEMALE' else 'MALE' end,
                        current_date - (v_age * 365 + 30), '+91', '98' || lpad(n::text, 8, '0'),
                        v_blood[(n % 6) + 1], 'India', c.state, c.city, 'Demo Street ' || n,
                        'Demo Public School', (v_age - 5)::text, case when n % 5 = 0 then 'LEFT' else 'RIGHT' end,
                        v_status);
                insert into student_contact (id, version, created_at, updated_at, organization_id, student_id, name,
                                             relationship, country_code, mobile, email, sort_order)
                values (gen_random_uuid(), 0, now(), now(), v_org, v_student, 'Parent ' || v_last, 'Parent', '+91',
                        '97' || lpad(n::text, 8, '0'), 'demo.parent.' || n || '@example.test', 0);
                insert into student_history (id, organization_id, student_id, event_type, occurred_at)
                values (gen_random_uuid(), v_org, v_student, 'REGISTERED', now());
            end if;

            -- Placement: Active and Inactive students sit in one batch (alternating); Submitted ones wait for approval.
            if v_status <> 'SUBMITTED' then
                insert into student_batch (student_id, batch_id)
                values (v_student, case when s % 2 = 1 then v_batch1 else v_batch2 end)
                on conflict do nothing;
            end if;
        end loop;
    end loop;
end
$$;

commit;

\echo 'Demo data now in this organization:'
select c.name as center,
       (select count(*) from batch b where b.center_id = c.id) as batches,
       (select count(*) from student s where s.center_id = c.id and s.status = 'ACTIVE') as active_students,
       (select count(*) from student s where s.center_id = c.id and s.status = 'INACTIVE') as inactive_students,
       (select count(*) from student s where s.center_id = c.id and s.status = 'SUBMITTED') as submitted_students
  from center c
 where c.organization_id = (select id from organization where parent_id is null and lower(name) = lower(:'org'))
   and c.name in ('Demo North', 'Demo South', 'Demo East')
 order by c.name;
