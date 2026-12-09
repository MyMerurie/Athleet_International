-- Second layer of demo data, on top of scripts/dummy-data.sql (run that first: it creates the Demo North/South/East centers,
-- their batches and 24 demo students, which everything here hangs off).
--
-- Adds, per area of the app:
--   Attendance      ~4 weeks of class sessions per batch (approved / pending / rejected / draft) with present-absent marks;
--                   5 days of punch in/out for the test coach (if coach@<domain> exists)
--   Fees            settings, 3 plans, an assignment + invoice per active student in every state (paid, partly paid, due,
--                   overdue, cash / UPI / cheque, cleared and bounced cheques) with payments and receipts
--   Assessments     a test with 3 parameters (+ age/gender norms), one assessment per center, one batch completed with scores
--   Coaching        3 activity categories, 4 drills, lesson plans (published and draft) per batch
--   Student records injuries, tags, star ratings (3 categories), competition results
--   Communication   posts (published with RSVP, draft, archived), message templates, sent campaigns with recipients
--   Requests        expenses (pending / approved / rejected), item requests with lines, a deletion request
--
-- Idempotent: every block checks for its own rows first, so re-running adds nothing new. Org-level items are prefixed
-- "Demo " so scripts/dummy-data-remove.sql can find them. Staff-owned rows (sessions, expenses, posts...) are attributed to
-- coach@<domain> if that account exists, else owner@<domain>, else any active staff member of the org.
--
--   psql "<connection-string>" \
--     -v org='<primary organization name>' \
--     [-v domain='<test email domain used by test-accounts.sql>'] \
--     -f scripts/dummy-data-extra.sql
--
-- Suggested order: dummy-data.sql -> test-accounts.sql -> dummy-data.sql (coach onto batches) -> dummy-data-extra.sql.
-- Not seeded on purpose: org settings / terms / notification toggles / attendance config (the app creates those with its
-- own defaults on first use), file uploads (selfies, receipts, drill media: no stored files), and platform-admin data.

\set ON_ERROR_STOP on
-- org / domain fall back to test defaults (see _defaults.sql); pass -v to override.
\ir _defaults.sql

select set_config('t.org', :'org', false) as s1, set_config('t.domain', :'domain', false) as s2 \gset

begin;

do $$
declare
    v_org        uuid;
    v_org_name   text;
    v_currency   text;
    v_domain     text := lower(current_setting('t.domain'));
    v_actor      uuid;
    v_actor_name text;
    v_admin      uuid;
    v_admin_name text;
    v_coach      uuid;
    v_n          int;
    v_fy         text;
    v_year       int;
    v_inv_prefix text;
    v_rcp_prefix text;
    v_center_n   uuid;
    c            record;
    bt           record;
    dt           record;
    st           record;
    r            record;
    u            record;
    v_sess       uuid;
    v_status     text;
    v_ago        int;
    v_test       uuid;
    v_param      uuid;
    v_cat        uuid;
    v_drill1     uuid;
    v_drill2     uuid;
    v_drill3     uuid;
    v_assess     uuid;
    v_ab         uuid;
    v_b1         uuid;
    v_b2         uuid;
    v_plan       uuid;
    v_post       uuid;
    v_camp       uuid;
    v_req        uuid;
    v_lvl        uuid;
    v_rank       uuid;
    v_plan_monthly uuid;
    v_plan_pack    uuid;
    v_assign     uuid;
    v_inv        uuid;
    v_pay        uuid;
    v_total      numeric := 1500.00;
    v_paid       numeric;
    v_inv_status text;
    v_due        date;
begin
    select id, name, currency into v_org, v_org_name, v_currency from organization
     where parent_id is null and lower(name) = lower(current_setting('t.org'));
    if v_org is null then
        raise exception 'No primary organization named "%"', current_setting('t.org');
    end if;

    select count(*) into v_n from student where organization_id = v_org and lower(email) like 'demo.student.%@example.test';
    if v_n = 0 then
        raise exception 'No demo students found. Run scripts/dummy-data.sql first.';
    end if;

    -- Who the seeded staff-owned rows belong to.
    if v_domain <> '' then
        select id into v_coach from app_user where lower(email) = 'coach@' || v_domain;
        select id into v_admin from app_user where lower(email) = 'owner@' || v_domain;
    end if;
    v_actor := coalesce(v_coach, v_admin,
                        (select user_id from membership where organization_id = v_org and status = 'ACTIVE' order by created_at limit 1),
                        (select id from app_user order by created_at limit 1));
    v_admin := coalesce(v_admin, v_actor);
    select trim(first_name || ' ' || coalesce(last_name, '')) into v_actor_name from app_user where id = v_actor;
    select trim(first_name || ' ' || coalesce(last_name, '')) into v_admin_name from app_user where id = v_admin;

    select id into v_center_n from center where organization_id = v_org and name = 'Demo North';

    ------------------------------------------------------------------------------------------------------------------
    -- ATTENDANCE: sessions on each batch's training days over the last 4 weeks, with marks for the active students.
    ------------------------------------------------------------------------------------------------------------------
    for bt in
        select b.id as batch_id, b.center_id, b.name
          from batch b join center ce on ce.id = b.center_id
         where b.organization_id = v_org and ce.name in ('Demo North', 'Demo South', 'Demo East')
    loop
        for dt in
            select g::date as day
              from generate_series(current_date - 28, current_date - 1, interval '1 day') g
             where extract(isodow from g)::int = any (case when bt.name = 'U12 Morning' then array[1, 3, 5] else array[2, 4, 6] end)
        loop
            v_ago := current_date - dt.day;
            v_status := case when v_ago > 7 then 'APPROVED' when v_ago >= 5 then 'SUBMITTED'
                             when v_ago >= 3 then 'REJECTED' else 'DRAFT' end;
            v_sess := null;
            insert into attendance_session (id, version, created_at, updated_at, organization_id, center_id, batch_id,
                                            session_date, status, created_by, marked_by, marked_at, submitted_by, submitted_at,
                                            reviewed_by, reviewed_at, review_reason)
            values (gen_random_uuid(), 0, now(), now(), v_org, bt.center_id, bt.batch_id, dt.day, v_status, v_actor,
                    v_actor, dt.day + time '09:00',
                    case when v_status <> 'DRAFT' then v_actor end,
                    case when v_status <> 'DRAFT' then dt.day + time '09:30' end,
                    case when v_status in ('APPROVED', 'REJECTED') then v_admin end,
                    case when v_status in ('APPROVED', 'REJECTED') then dt.day + time '18:00' end,
                    case when v_status = 'REJECTED' then 'Demo: please recheck the absentees' end)
            on conflict (batch_id, session_date) do nothing
            returning id into v_sess;
            if v_sess is not null then
                insert into attendance_mark (id, version, created_at, updated_at, session_id, student_id, status, remark)
                select gen_random_uuid(), 0, now(), now(), v_sess, sb.student_id,
                       case when abs(hashtext(sb.student_id::text || dt.day::text)) % 10 < 8 then 'PRESENT' else 'ABSENT' end,
                       null
                  from student_batch sb join student s on s.id = sb.student_id
                 where sb.batch_id = bt.batch_id and s.status = 'ACTIVE';
            end if;
        end loop;
    end loop;

    -- Staff punches for the test coach at their own center, last 5 working days.
    if v_coach is not null then
        for r in
            select m.center_id, ce.latitude, ce.longitude
              from membership m join center ce on ce.id = m.center_id
             where m.user_id = v_coach and m.organization_id = v_org and m.status = 'ACTIVE' and m.center_id is not null
        loop
            for dt in
                select g::date as day from generate_series(current_date - 7, current_date - 1, interval '1 day') g
                 where extract(isodow from g)::int between 1 and 5
            loop
                if not exists (select 1 from staff_attendance where organization_id = v_org and user_id = v_coach and work_date = dt.day) then
                    insert into staff_attendance (id, version, created_at, updated_at, organization_id, user_id, center_id, work_date,
                                                  in_at, out_at, source, in_latitude, in_longitude, in_accuracy_m, in_distance_m,
                                                  in_outside_geofence, out_latitude, out_longitude, out_accuracy_m, out_distance_m,
                                                  out_outside_geofence, tasks_accomplished)
                    values (gen_random_uuid(), 0, now(), now(), v_org, v_coach, r.center_id, dt.day,
                            (dt.day::timestamp + time '15:45') at time zone 'Asia/Kolkata',
                            (dt.day::timestamp + time '19:05') at time zone 'Asia/Kolkata',
                            'WEB', r.latitude, r.longitude, 12, 20, false, r.latitude, r.longitude, 15, 25, false,
                            'Demo seed: ran evening batch drills');
                end if;
            end loop;
        end loop;
    end if;

    ------------------------------------------------------------------------------------------------------------------
    -- FEES
    ------------------------------------------------------------------------------------------------------------------
    insert into fee_settings (id, version, created_at, updated_at, organization_id)
    values (gen_random_uuid(), 0, now(), now(), v_org)
    on conflict (organization_id) do nothing;
    select invoice_prefix, receipt_prefix into v_inv_prefix, v_rcp_prefix from fee_settings where organization_id = v_org;
    v_year := extract(year from current_date)::int - case when extract(month from current_date) < 4 then 1 else 0 end;
    v_fy := v_year || '-' || lpad(((v_year + 1) % 100)::text, 2, '0');

    for r in
        select * from (values
            ('Demo Monthly Coaching',   'MONTHLY',      1500.00, null::int),
            ('Demo Quarterly Coaching', 'QUARTERLY',    4200.00, null::int),
            ('Demo 10-Session Pack',    'SESSION_PACK', 2000.00, 10)
        ) as t(name, cycle, amount, sessions)
    loop
        if not exists (select 1 from fee_plan where organization_id = v_org and name = r.name) then
            insert into fee_plan (id, version, created_at, updated_at, organization_id, name, description, billing_cycle,
                                  amount, session_count, currency, tax_applicable, active)
            values (gen_random_uuid(), 0, now(), now(), v_org, r.name, 'Demo fee plan (seed data)', r.cycle, r.amount,
                    r.sessions, v_currency, true, true);
        end if;
    end loop;
    select id into v_plan_monthly from fee_plan where organization_id = v_org and name = 'Demo Monthly Coaching';
    select id into v_plan_pack from fee_plan where organization_id = v_org and name = 'Demo 10-Session Pack';

    -- One assignment and one invoice per active demo student; the invoice state cycles through every case.
    for st in
        select s.id, s.center_id, s.first_name, row_number() over (order by s.student_no) as rn
          from student s
         where s.organization_id = v_org and lower(s.email) like 'demo.student.%@example.test' and s.status = 'ACTIVE'
    loop
        if exists (select 1 from fee_invoice where organization_id = v_org and student_id = st.id and description like 'Demo %') then
            continue;
        end if;

        v_assign := gen_random_uuid();
        insert into student_fee_assignment (id, version, created_at, updated_at, organization_id, student_id, center_id,
                                            fee_plan_id, start_date, next_due_date, total_sessions, used_sessions,
                                            emi_installments, custom_amount, status)
        values (v_assign, 0, now(), now(), v_org, st.id, st.center_id,
                case when st.rn % 5 = 0 then v_plan_pack else v_plan_monthly end,
                current_date - 60, current_date + 10,
                case when st.rn % 5 = 0 then 10 end, case when st.rn % 5 = 0 then 3 else 0 end, 1, null, 'ACTIVE');

        v_inv := gen_random_uuid();
        case (st.rn % 6)::int
            when 0 then v_inv_status := 'PAID';           v_paid := v_total; v_due := current_date - 20;
            when 1 then v_inv_status := 'DUE';            v_paid := 0;       v_due := current_date + 10;
            when 2 then v_inv_status := 'OVERDUE';        v_paid := 0;       v_due := current_date - 15;
            when 3 then v_inv_status := 'PARTIALLY_PAID'; v_paid := 700;     v_due := current_date - 3;
            when 4 then v_inv_status := 'PAID';           v_paid := v_total; v_due := current_date - 12;
            else        v_inv_status := 'OVERDUE';        v_paid := 0;       v_due := current_date - 25;
        end case;

        insert into fee_invoice (id, version, created_at, updated_at, organization_id, student_id, center_id, assignment_id,
                                 invoice_number, financial_year, order_type, description, base_amount, discount_amount,
                                 tax_amount, total_amount, paid_amount, waived_amount, due_date, installment_no,
                                 installment_total, status)
        values (v_inv, 0, now(), now(), v_org, st.id, st.center_id, v_assign,
                v_inv_prefix || '-' || v_fy || '-' || lpad(nextval('fee_number_seq')::text, 5, '0'), v_fy, 'FEE_INVOICE',
                'Demo fee - ' || to_char(v_due, 'Mon YYYY'), v_total, 0, 0, v_total, v_paid, 0, v_due, 1, 1, v_inv_status);

        -- Payments: cash / UPI for most; one case with a cleared cheque; one with a bounced cheque.
        if st.rn % 6 in (0, 3) then
            insert into fee_payment (id, version, created_at, updated_at, organization_id, invoice_id, student_id, center_id,
                                     receipt_number, amount, payment_mode, status, reference_no, paid_at, recorded_by_user_id, notes)
            values (gen_random_uuid(), 0, now(), now(), v_org, v_inv, st.id, st.center_id,
                    v_rcp_prefix || '-' || v_fy || '-' || lpad(nextval('fee_number_seq')::text, 5, '0'),
                    v_paid, case when st.rn % 12 < 6 then 'CASH' else 'UPI' end, 'COMPLETED',
                    case when st.rn % 12 >= 6 then 'DEMO-UPI-' || st.rn end, now() - interval '4 days', v_admin, 'Demo payment');
        elsif st.rn % 6 = 4 then
            v_pay := gen_random_uuid();
            insert into fee_payment (id, version, created_at, updated_at, organization_id, invoice_id, student_id, center_id,
                                     receipt_number, amount, payment_mode, status, paid_at, recorded_by_user_id, notes)
            values (v_pay, 0, now(), now(), v_org, v_inv, st.id, st.center_id,
                    v_rcp_prefix || '-' || v_fy || '-' || lpad(nextval('fee_number_seq')::text, 5, '0'),
                    v_total, 'CHEQUE', 'COMPLETED', now() - interval '6 days', v_admin, 'Demo cheque payment');
            insert into fee_cheque (id, version, created_at, updated_at, organization_id, payment_id, invoice_id, student_id,
                                    center_id, cheque_number, bank_name, branch_name, cheque_date, amount, status, cleared_at)
            values (gen_random_uuid(), 0, now(), now(), v_org, v_pay, v_inv, st.id, st.center_id,
                    lpad((100000 + st.rn)::text, 6, '0'), 'Demo Bank', 'Main Branch', current_date - 10, v_total, 'CLEARED',
                    now() - interval '6 days');
        elsif st.rn % 6 = 5 then
            v_pay := gen_random_uuid();
            insert into fee_payment (id, version, created_at, updated_at, organization_id, invoice_id, student_id, center_id,
                                     amount, payment_mode, status, recorded_by_user_id, notes)
            values (v_pay, 0, now(), now(), v_org, v_inv, st.id, st.center_id, v_total, 'CHEQUE', 'FAILED', v_admin,
                    'Demo bounced cheque');
            insert into fee_cheque (id, version, created_at, updated_at, organization_id, payment_id, invoice_id, student_id,
                                    center_id, cheque_number, bank_name, branch_name, cheque_date, amount, status, bounce_reason)
            values (gen_random_uuid(), 0, now(), now(), v_org, v_pay, v_inv, st.id, st.center_id,
                    lpad((100000 + st.rn)::text, 6, '0'), 'Demo Bank', 'Main Branch', current_date - 20, v_total, 'BOUNCED',
                    'Insufficient funds');
        end if;
    end loop;

    ------------------------------------------------------------------------------------------------------------------
    -- ASSESSMENTS: one test with three parameters and norms, one assessment per center (batch 1 completed with scores).
    ------------------------------------------------------------------------------------------------------------------
    select id into v_test from assessment_test where organization_id = v_org and lower(name) = 'demo fitness test';
    if v_test is null then
        v_test := gen_random_uuid();
        insert into assessment_test (id, version, created_at, updated_at, organization_id, name, description, status, created_by_user_id)
        values (v_test, 0, now(), now(), v_org, 'Demo Fitness Test', 'Speed, power and agility (seed data)', 'ACTIVE', v_actor);

        v_param := gen_random_uuid();
        insert into assessment_parameter (id, version, created_at, updated_at, organization_id, test_id, name, area, description,
                                          unit, score_type, comment_rule, better_when, display_order)
        values (v_param, 0, now(), now(), v_org, v_test, 'Demo 30m Sprint', 'Speed', 'Time over 30 metres', 's',
                'NUMERIC', 'OPTIONAL', 'LOWER', 1);
        insert into assessment_norm (id, version, created_at, updated_at, organization_id, parameter_id, gender, age_from, age_to,
                                     grade2, grade3, grade4, grade5)
        values (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'MALE',   9, 12, 6.800, 6.200, 5.800, 5.400),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'MALE',  13, 16, 6.200, 5.700, 5.300, 4.900),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'FEMALE', 9, 12, 7.200, 6.600, 6.200, 5.800),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'FEMALE',13, 16, 6.700, 6.200, 5.800, 5.400);

        v_param := gen_random_uuid();
        insert into assessment_parameter (id, version, created_at, updated_at, organization_id, test_id, name, area, description,
                                          unit, score_type, comment_rule, better_when, display_order)
        values (v_param, 0, now(), now(), v_org, v_test, 'Demo Vertical Jump', 'Power', 'Standing vertical jump', 'cm',
                'NUMERIC', 'OPTIONAL', 'HIGHER', 2);
        insert into assessment_norm (id, version, created_at, updated_at, organization_id, parameter_id, gender, age_from, age_to,
                                     grade2, grade3, grade4, grade5)
        values (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'MALE',   9, 12, 20.000, 26.000, 32.000, 38.000),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'MALE',  13, 16, 28.000, 35.000, 42.000, 50.000),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'FEMALE', 9, 12, 18.000, 23.000, 29.000, 35.000),
               (gen_random_uuid(), 0, now(), now(), v_org, v_param, 'FEMALE',13, 16, 24.000, 30.000, 36.000, 43.000);

        v_param := gen_random_uuid();
        insert into assessment_parameter (id, version, created_at, updated_at, organization_id, test_id, name, area, description,
                                          unit, score_type, comment_rule, better_when, display_order)
        values (v_param, 0, now(), now(), v_org, v_test, 'Demo Agility', 'Agility', 'Cone agility run, coach rating', null,
                'DROPDOWN', 'OPTIONAL', 'NOT_RANKED', 3);
        insert into assessment_parameter_option (parameter_id, sort_order, label)
        values (v_param, 0, 'Poor'), (v_param, 1, 'Average'), (v_param, 2, 'Good'), (v_param, 3, 'Excellent');
    end if;

    for c in
        select id, name from center where organization_id = v_org and name in ('Demo North', 'Demo South', 'Demo East')
    loop
        if exists (select 1 from assessment where organization_id = v_org and center_id = c.id and name like 'Demo %') then
            continue;
        end if;
        select id into v_b1 from batch where center_id = c.id and name = 'U12 Morning';
        select id into v_b2 from batch where center_id = c.id and name = 'U16 Evening';

        v_assess := gen_random_uuid();
        insert into assessment (id, version, created_at, updated_at, organization_id, center_id, name, start_date, end_date,
                                frequency, show_on_home, created_by_user_id)
        values (v_assess, 0, now(), now(), v_org, c.id, 'Demo Term 1 Fitness - ' || c.name, current_date - 14, current_date + 14,
                'ONE_TIME', true, v_actor);
        insert into assessment_test_link (assessment_id, test_id) values (v_assess, v_test);
        if v_coach is not null then
            insert into assessment_staff (assessment_id, user_id) values (v_assess, v_coach);
        end if;

        v_ab := gen_random_uuid();
        insert into assessment_batch (id, version, created_at, updated_at, organization_id, assessment_id, batch_id, center_id,
                                      status, assessed_on, saved_at, saved_by_user_id, completed_at, completed_by_user_id)
        values (v_ab, 0, now(), now(), v_org, v_assess, v_b1, c.id, 'COMPLETED', current_date - 7, now() - interval '7 days',
                v_actor, now() - interval '7 days', v_actor);
        insert into assessment_batch (id, version, created_at, updated_at, organization_id, assessment_id, batch_id, center_id, status)
        values (gen_random_uuid(), 0, now(), now(), v_org, v_assess, v_b2, c.id, 'DRAFT');

        insert into assessment_score (id, version, created_at, updated_at, organization_id, assessment_id, assessment_batch_id,
                                      student_id, parameter_id, numeric_value, option_label, comment)
        select gen_random_uuid(), 0, now(), now(), v_org, v_assess, v_ab, sb.student_id, p.id,
               case when p.name = 'Demo 30m Sprint' then round((5.0 + (abs(hashtext(sb.student_id::text)) % 30) / 10.0)::numeric, 3)
                    when p.name = 'Demo Vertical Jump' then (22 + abs(hashtext(sb.student_id::text || 'j')) % 20)::numeric end,
               case when p.score_type = 'DROPDOWN'
                    then (array['Poor', 'Average', 'Good', 'Excellent'])[1 + abs(hashtext(sb.student_id::text || 'a')) % 4] end,
               null
          from student_batch sb
          join student s on s.id = sb.student_id and s.status = 'ACTIVE'
          cross join assessment_parameter p
         where sb.batch_id = v_b1 and p.test_id = v_test;
    end loop;

    ------------------------------------------------------------------------------------------------------------------
    -- COACHING: categories, drills, lesson plans
    ------------------------------------------------------------------------------------------------------------------
    for r in select * from (values ('Demo Dribbling'), ('Demo Passing'), ('Demo Fitness')) as t(name) loop
        if not exists (select 1 from activity_category where organization_id = v_org and parent_id is null and lower(name) = lower(r.name)) then
            insert into activity_category (id, version, created_at, updated_at, organization_id, parent_id, name, scope, active)
            values (gen_random_uuid(), 0, now(), now(), v_org, null, r.name, 'ACADEMY', true);
        end if;
    end loop;

    for r in
        select * from (values
            ('Demo Cone Slalom',      'Demo Dribbling', 'Close control at pace',      'Set 8 cones 1m apart in a line.',            'Dribble through, touch with both feet, return at speed.', 'Head up, small touches.'),
            ('Demo Triangle Passing', 'Demo Passing',   'First touch and weight of pass', 'Three players on a 5m triangle.',          'Pass and follow your pass; switch direction every minute.', 'Open body, receive on back foot.'),
            ('Demo Rondo 4v2',        'Demo Passing',   'Possession under pressure',    '10x10m grid, 4 attackers, 2 defenders.',    'Keep possession; defender who wins the ball swaps in.',   'Create angles, one or two touches.'),
            ('Demo Shuttle Runs',     'Demo Fitness',   'Speed endurance',              'Two lines 20m apart.',                       '6 x 20m shuttles with 30s rest.',                         'Drive off the plant foot.')
        ) as t(name, cat, objective, setup, instructions, points)
    loop
        if not exists (select 1 from coaching_drill where organization_id = v_org and lower(name) = lower(r.name)) then
            select id into v_cat from activity_category where organization_id = v_org and parent_id is null and lower(name) = lower(r.cat);
            insert into coaching_drill (id, version, created_at, updated_at, organization_id, category_id, name, objective, setup,
                                        instructions, coaching_points, status, created_by_user_id)
            values (gen_random_uuid(), 0, now(), now(), v_org, v_cat, r.name, r.objective, r.setup, r.instructions, r.points,
                    'ACTIVE', v_actor);
        end if;
    end loop;
    select id into v_drill1 from coaching_drill where organization_id = v_org and name = 'Demo Cone Slalom';
    select id into v_drill2 from coaching_drill where organization_id = v_org and name = 'Demo Triangle Passing';
    select id into v_drill3 from coaching_drill where organization_id = v_org and name = 'Demo Shuttle Runs';

    for bt in
        select b.id as batch_id, b.center_id, b.name as batch_name, ce.name as center_name
          from batch b join center ce on ce.id = b.center_id
         where b.organization_id = v_org and ce.name in ('Demo North', 'Demo South', 'Demo East')
    loop
        if not exists (select 1 from lesson_plan where organization_id = v_org and batch_id = bt.batch_id and name like 'Demo %') then
            v_plan := gen_random_uuid();
            insert into lesson_plan (id, version, created_at, updated_at, organization_id, center_id, batch_id, name, plan_date,
                                     objective, notes, status, created_by_user_id)
            values (v_plan, 0, now(), now(), v_org, bt.center_id, bt.batch_id,
                    'Demo Plan - ' || bt.center_name || ' - ' || bt.batch_name, current_date + 2,
                    'Ball control and passing', 'Seed data',
                    case when bt.batch_name = 'U12 Morning' then 'PUBLISHED' else 'DRAFT' end, v_actor);
            insert into lesson_plan_item (plan_id, sort_order, item_id, drill_id, duration_minutes, notes)
            values (v_plan, 0, gen_random_uuid(), v_drill1, 15, 'Warm-up'),
                   (v_plan, 1, gen_random_uuid(), v_drill2, 20, null),
                   (v_plan, 2, gen_random_uuid(), v_drill3, 10, 'Finish with conditioning');
        end if;
    end loop;

    ------------------------------------------------------------------------------------------------------------------
    -- STUDENT RECORDS: injuries, tags, ratings, competitions
    ------------------------------------------------------------------------------------------------------------------
    for st in
        select s.id, s.first_name, row_number() over (order by s.student_no) as rn
          from student s where s.organization_id = v_org and lower(s.email) like 'demo.student.%@example.test' and s.status = 'ACTIVE'
    loop
        if st.rn % 6 = 1 and not exists (select 1 from student_injury where student_id = st.id) then
            insert into student_injury (id, version, created_at, updated_at, organization_id, student_id, injury_date, body_part,
                                        severity, description, recovered_on)
            values (gen_random_uuid(), 0, now(), now(), v_org, st.id, current_date - 30,
                    (array['Ankle', 'Knee', 'Hamstring'])[1 + (st.rn::int % 3)],
                    (array['MINOR', 'MODERATE', 'SEVERE'])[1 + (st.rn::int % 3)], 'Demo injury (seed data)',
                    case when st.rn % 12 = 1 then current_date - 10 end);
        end if;
        if st.rn % 4 = 0 then
            insert into student_tag (student_id, tag) values (st.id, 'Scholarship') on conflict do nothing;
        end if;
        if st.rn % 7 = 0 then
            insert into student_tag (student_id, tag) values (st.id, 'Goalkeeper') on conflict do nothing;
        end if;
    end loop;

    -- Star labels are org-wide defaults; only added if missing.
    insert into rating_label (id, version, created_at, updated_at, organization_id, stars, label)
    select gen_random_uuid(), 0, now(), now(), v_org, t.stars, t.label
      from (values (1, 'Needs work'), (2, 'Fair'), (3, 'Good'), (4, 'Very good'), (5, 'Excellent')) as t(stars, label)
    on conflict (organization_id, stars) do nothing;

    for r in select * from (values ('Demo Discipline', 1), ('Demo Teamwork', 2), ('Demo Skill', 3)) as t(name, ord) loop
        if not exists (select 1 from rating_category where organization_id = v_org and lower(name) = lower(r.name)) then
            insert into rating_category (id, version, created_at, updated_at, organization_id, name, active, sort_order)
            values (gen_random_uuid(), 0, now(), now(), v_org, r.name, true, r.ord);
        end if;
    end loop;
    for st in
        select s.id, row_number() over (order by s.student_no) as rn
          from student s where s.organization_id = v_org and lower(s.email) like 'demo.student.%@example.test' and s.status = 'ACTIVE'
    loop
        if st.rn % 2 = 0 and not exists (select 1 from student_rating sr join rating_category rc on rc.id = sr.category_id
                                          where sr.student_id = st.id and rc.name like 'Demo %') then
            insert into student_rating (id, version, created_at, updated_at, organization_id, student_id, category_id, stars,
                                        comment, rated_on, rated_by_user_id)
            select gen_random_uuid(), 0, now(), now(), v_org, st.id, rc.id, 1 + ((st.rn::int + rc.sort_order) % 5),
                   case when rc.sort_order = 3 then 'Demo rating (seed data)' end, current_date - (st.rn::int % 10), v_actor
              from rating_category rc where rc.organization_id = v_org and rc.name like 'Demo %';
        end if;
    end loop;

    for r in select * from (values ('Demo District', 1), ('Demo State', 2), ('Demo National', 3)) as t(name, ord) loop
        if not exists (select 1 from competition_level where organization_id = v_org and lower(sport) = 'football' and lower(name) = lower(r.name)) then
            insert into competition_level (id, version, created_at, updated_at, organization_id, sport, name, sort_order)
            values (gen_random_uuid(), 0, now(), now(), v_org, 'Football', r.name, r.ord);
        end if;
    end loop;
    for r in select * from (values ('Demo Winner', 100, 1), ('Demo Runner-up', 70, 2), ('Demo Semi-finalist', 40, 3), ('Demo Participant', 10, 4)) as t(label, pts, ord) loop
        if not exists (select 1 from competition_rank where organization_id = v_org and lower(sport) = 'football' and lower(label) = lower(r.label)) then
            insert into competition_rank (id, version, created_at, updated_at, organization_id, sport, label, points, sort_order)
            values (gen_random_uuid(), 0, now(), now(), v_org, 'Football', r.label, r.pts, r.ord);
        end if;
    end loop;
    for st in
        select s.id, row_number() over (order by s.student_no) as rn
          from student s where s.organization_id = v_org and lower(s.email) like 'demo.student.%@example.test' and s.status = 'ACTIVE'
    loop
        if st.rn % 3 = 0 and not exists (select 1 from student_competition where student_id = st.id and name like 'Demo %') then
            select id into v_lvl from competition_level where organization_id = v_org and name = (array['Demo District', 'Demo State', 'Demo National'])[1 + (st.rn::int % 3)];
            select id into v_rank from competition_rank where organization_id = v_org and label = (array['Demo Winner', 'Demo Runner-up', 'Demo Semi-finalist', 'Demo Participant'])[1 + (st.rn::int % 4)];
            insert into student_competition (id, version, created_at, updated_at, organization_id, student_id, name, level_id, rank_id,
                                             competition_date, venue, notes, created_by_user_id)
            values (gen_random_uuid(), 0, now(), now(), v_org, st.id, 'Demo Inter-Academy Cup', v_lvl, v_rank,
                    current_date - (20 + st.rn::int), 'Demo Stadium', 'Seed data', v_actor);
        end if;
    end loop;

    ------------------------------------------------------------------------------------------------------------------
    -- COMMUNICATION: posts (+RSVPs), templates, campaigns
    ------------------------------------------------------------------------------------------------------------------
    for r in
        select * from (values
            ('Demo: Welcome to the new season', 'ACADEMY', null::uuid, v_org_name,   'PUBLISHED', false, 'We are excited to start the new season. Check your batch timings in the app.'),
            ('Demo: Friendly match this weekend','CENTER',  v_center_n, 'Demo North', 'PUBLISHED', true,  'Friendly match against a neighbouring academy on Saturday. Please RSVP.'),
            ('Demo: Holiday schedule (draft)',   'ACADEMY', null::uuid, v_org_name,   'DRAFT',     false, 'Draft holiday timetable, not yet published.'),
            ('Demo: Last season recap',          'ACADEMY', null::uuid, v_org_name,   'ARCHIVED',  false, 'Archived announcement from last season.')
        ) as t(title, scope, target, label, status, rsvp, body)
    loop
        if not exists (select 1 from post where organization_id = v_org and title = r.title) then
            v_post := gen_random_uuid();
            insert into post (id, version, created_at, updated_at, organization_id, title, content, author_user_id, author_name,
                              posted_date, status, audience_scope, audience_target_id, audience_label, rsvp_enabled)
            values (v_post, 0, now(), now(), v_org, r.title, r.body, v_actor, v_actor_name, current_date - 2, r.status, r.scope,
                    r.target, r.label, r.rsvp);
            if r.rsvp then
                v_n := 0;
                for u in
                    select id, trim(first_name || ' ' || coalesce(last_name, '')) as full_name from app_user
                     where v_domain <> '' and lower(email) like '%@' || v_domain
                       and lower(split_part(email, '@', 1)) in ('owner', 'admin', 'manager', 'clustermanager', 'centermanager', 'coach')
                     order by email
                loop
                    insert into post_rsvp (id, version, created_at, updated_at, post_id, user_id, user_name, response, responded_at)
                    values (gen_random_uuid(), 0, now(), now(), v_post, u.id, u.full_name,
                            (array['GOING', 'MAYBE', 'NOT_GOING'])[1 + (v_n % 3)], now() - interval '1 day')
                    on conflict (post_id, user_id) do nothing;
                    v_n := v_n + 1;
                end loop;
            end if;
        end if;
    end loop;

    for r in
        select * from (values
            ('Demo Fee reminder',     'EMAIL', 'Fee reminder',     'Dear parent, the fee for {studentName} is due on {dueDate}.'),
            ('Demo Training update',  'SMS',   null,               'Training for {batchName} is moved to 6 PM today.')
        ) as t(name, channel, subject, body)
    loop
        if not exists (select 1 from message_template where organization_id = v_org and name = r.name) then
            insert into message_template (id, version, created_at, updated_at, organization_id, name, channel, subject, body, active, created_by)
            values (gen_random_uuid(), 0, now(), now(), v_org, r.name, r.channel, r.subject, r.body, true, v_actor);
        end if;
    end loop;

    for c in
        select id, name, row_number() over (order by name) as rn
          from center where organization_id = v_org and name in ('Demo North', 'Demo South')
    loop
        if not exists (select 1 from message_campaign where organization_id = v_org and subject = 'Demo: Welcome message - ' || c.name) then
            v_camp := gen_random_uuid();
            insert into message_campaign (id, version, created_at, updated_at, organization_id, sender_user_id, sender_name,
                                          recipient_scope, target_id, target_label, channel, subject, body, recipient_count,
                                          status, sent_at)
            values (v_camp, 0, now(), now(), v_org, v_actor, v_actor_name, 'CENTER', c.id, c.name, 'EMAIL',
                    'Demo: Welcome message - ' || c.name, 'Welcome to the new season!', 5, 'LOGGED', now() - interval '3 days');
            insert into message_recipient (id, version, created_at, updated_at, campaign_id, organization_id, recipient_student_id,
                                           recipient_name, recipient_contact, channel, delivery_status, read_at)
            select gen_random_uuid(), 0, now(), now(), v_camp, v_org, s.id, trim(s.first_name || ' ' || coalesce(s.last_name, '')),
                   s.email, 'EMAIL', 'LOGGED', case when s.student_no % 2 = 0 then now() - interval '2 days' end
              from student s
             where s.center_id = c.id and s.status = 'ACTIVE' and lower(s.email) like 'demo.student.%@example.test'
             order by s.student_no limit 5;
        end if;
    end loop;

    ------------------------------------------------------------------------------------------------------------------
    -- REQUESTS: expenses, item requests, deletion request
    ------------------------------------------------------------------------------------------------------------------
    for r in
        select * from (values
            ('Demo Match footballs',     'Equipment',      4200.00, 'PENDING',  current_date - 3),
            ('Demo Bus hire for match',  'Travel',         6500.00, 'APPROVED', current_date - 9),
            ('Demo Water and snacks',    'Refreshments',    850.00, 'APPROVED', current_date - 12),
            ('Demo Ground booking',      'Facility rental',12000.00,'REJECTED', current_date - 15),
            ('Demo First-aid kit refill','Medical',         950.00, 'PENDING',  current_date - 1)
        ) as t(title, category, amount, status, d)
    loop
        if not exists (select 1 from expense where organization_id = v_org and title = r.title) then
            insert into expense (id, version, created_at, updated_at, organization_id, center_id, staff_user_id, staff_name,
                                 expense_date, title, category, amount, description, status, reviewed_by_user_id, reviewed_by_name,
                                 reviewed_at, rejection_reason)
            values (gen_random_uuid(), 0, now(), now(), v_org, v_center_n, v_actor, v_actor_name, r.d, r.title, r.category, r.amount,
                    'Seed data', r.status,
                    case when r.status <> 'PENDING' then v_admin end, case when r.status <> 'PENDING' then v_admin_name end,
                    case when r.status <> 'PENDING' then now() - interval '2 days' end,
                    case when r.status = 'REJECTED' then 'Over the approved budget' end);
        end if;
    end loop;

    if not exists (select 1 from item_request where organization_id = v_org and request_for = 'Demo Match kits') then
        v_req := gen_random_uuid();
        insert into item_request (id, version, created_at, updated_at, organization_id, center_id, request_for, notes,
                                  requested_by_user_id, requested_by_name, status)
        values (v_req, 0, now(), now(), v_org, v_center_n, 'Demo Match kits', 'Needed before the friendly match',
                v_actor, v_actor_name, 'PENDING');
        insert into item_request_line (id, version, created_at, updated_at, item_request_id, item_name, item_size, quantity, description)
        values (gen_random_uuid(), 0, now(), now(), v_req, 'Jersey', 'M', 12, 'Home colours'),
               (gen_random_uuid(), 0, now(), now(), v_req, 'Jersey', 'L', 8,  'Home colours'),
               (gen_random_uuid(), 0, now(), now(), v_req, 'Football', 'Size 5', 6, null);
    end if;
    if not exists (select 1 from item_request where organization_id = v_org and request_for = 'Demo Training cones') then
        v_req := gen_random_uuid();
        insert into item_request (id, version, created_at, updated_at, organization_id, center_id, request_for, notes,
                                  requested_by_user_id, requested_by_name, status, reviewed_by_user_id, reviewed_by_name,
                                  reviewed_at, review_note)
        values (v_req, 0, now(), now(), v_org, v_center_n, 'Demo Training cones', null, v_actor, v_actor_name, 'APPROVED',
                v_admin, v_admin_name, now() - interval '5 days', 'Approved, collect from the store');
        insert into item_request_line (id, version, created_at, updated_at, item_request_id, item_name, item_size, quantity, description)
        values (gen_random_uuid(), 0, now(), now(), v_req, 'Cones', null, 30, 'Marker cones');
    end if;

    select s.id, trim(s.first_name || ' ' || coalesce(s.last_name, '')) || ' (#' || s.student_no || ')' as label, s.center_id
      into st
      from student s where s.organization_id = v_org and lower(s.email) = 'demo.student.16@example.test';
    if st.id is not null and not exists (select 1 from delete_request where organization_id = v_org and target_id = st.id) then
        insert into delete_request (id, version, created_at, updated_at, organization_id, center_id, target_type, target_id,
                                    target_label, reason, requested_by_user_id, requested_by_name, status)
        values (gen_random_uuid(), 0, now(), now(), v_org, st.center_id, 'STUDENT', st.id, st.label,
                'Demo: duplicate registration', v_actor, v_actor_name, 'PENDING');
    end if;
end
$$;

commit;

\echo 'Extra demo data in this organization:'
with o as (select id from organization where parent_id is null and lower(name) = lower(:'org'))
select 'attendance sessions' as item, count(*) from attendance_session where organization_id = (select id from o)
union all select 'attendance marks', count(*) from attendance_mark m join attendance_session s on s.id = m.session_id where s.organization_id = (select id from o)
union all select 'fee invoices (demo)', count(*) from fee_invoice where organization_id = (select id from o) and description like 'Demo %'
union all select 'fee payments', count(*) from fee_payment where organization_id = (select id from o) and notes like 'Demo %'
union all select 'assessments (demo)', count(*) from assessment where organization_id = (select id from o) and name like 'Demo %'
union all select 'assessment scores', count(*) from assessment_score where organization_id = (select id from o)
union all select 'drills (demo)', count(*) from coaching_drill where organization_id = (select id from o) and name like 'Demo %'
union all select 'lesson plans (demo)', count(*) from lesson_plan where organization_id = (select id from o) and name like 'Demo %'
union all select 'posts (demo)', count(*) from post where organization_id = (select id from o) and title like 'Demo:%'
union all select 'campaigns (demo)', count(*) from message_campaign where organization_id = (select id from o) and subject like 'Demo:%'
union all select 'expenses (demo)', count(*) from expense where organization_id = (select id from o) and title like 'Demo %'
union all select 'item requests (demo)', count(*) from item_request where organization_id = (select id from o) and request_for like 'Demo %';
