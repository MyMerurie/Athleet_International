-- Deletes ALL demo data made by scripts/dummy-data.sql and scripts/dummy-data-extra.sql:
--   everything attached to the Demo North / South / East centers and the demo students (demo.student.N@example.test),
--   plus org-level items whose names start with "Demo " (fee plans, tests, drills, categories, posts, templates, ...).
-- Real deletes, in one transaction: it is all-or-nothing. It stops with a foreign-key error (and changes nothing) if
-- someone has since attached other records to the demo data, for example a staff membership on a demo center (disable
-- or move the test accounts first: scripts/test-accounts-remove.sql) or a real record that points at a demo student.
-- Left in place on purpose: fee settings, star-rating labels and the other org-wide defaults the seed only created if missing.
--
--   psql "<connection-string>" -v org='<primary organization name>' -f scripts/dummy-data-remove.sql

\set ON_ERROR_STOP on
\if :{?org} \else \echo 'Missing -v org=...' \quit \endif

begin;

create temp table t_org on commit drop as
select id from organization where parent_id is null and lower(name) = lower(:'org');

do $$ begin
    if (select count(*) from t_org) = 0 then raise exception 'No primary organization with that name'; end if;
end $$;

create temp table t_center on commit drop as
select id from center
 where organization_id = (select id from t_org) and name in ('Demo North', 'Demo South', 'Demo East');

create temp table t_student on commit drop as
select id from student
 where organization_id = (select id from t_org) and lower(email) like 'demo.student.%@example.test';

create temp table t_batch on commit drop as
select id from batch where center_id in (select id from t_center);

-- Fees (cheque -> payment -> invoice -> assignment -> plan)
delete from fee_cheque  where student_id in (select id from t_student);
delete from fee_payment where student_id in (select id from t_student);
delete from fee_invoice where student_id in (select id from t_student);
delete from student_fee_assignment where student_id in (select id from t_student);
delete from fee_plan where organization_id = (select id from t_org) and name like 'Demo %';

-- Communication
delete from message_campaign where organization_id = (select id from t_org) and subject like 'Demo:%';  -- recipients cascade
delete from message_template where organization_id = (select id from t_org) and name like 'Demo %';
delete from post where organization_id = (select id from t_org) and title like 'Demo:%';                 -- RSVPs cascade

-- Requests
delete from expense where organization_id = (select id from t_org) and title like 'Demo %';
delete from item_request where organization_id = (select id from t_org) and request_for like 'Demo %';  -- lines cascade
delete from delete_request where organization_id = (select id from t_org) and reason like 'Demo:%';

-- Attendance
delete from attendance_session where batch_id in (select id from t_batch);                               -- marks cascade
delete from staff_attendance where center_id in (select id from t_center);

-- Assessments (scores, batches, links cascade from the assessment; parameters and norms from the test)
delete from assessment where organization_id = (select id from t_org) and name like 'Demo %';
delete from assessment_test where organization_id = (select id from t_org) and name like 'Demo %';

-- Coaching
delete from lesson_plan where organization_id = (select id from t_org) and name like 'Demo %';           -- items cascade
delete from coaching_drill where organization_id = (select id from t_org) and name like 'Demo %';
delete from activity_category where organization_id = (select id from t_org) and name like 'Demo %';

-- Students (batch placement, contacts, history, tags, injuries, ratings, competitions cascade)
delete from student where id in (select id from t_student);

delete from competition_level where organization_id = (select id from t_org) and name like 'Demo %';
delete from competition_rank  where organization_id = (select id from t_org) and label like 'Demo %';
delete from rating_category   where organization_id = (select id from t_org) and name like 'Demo %';

-- Batches and centers last (batch coaches and schedules cascade)
delete from batch  where id in (select id from t_batch);
delete from center where id in (select id from t_center);

select 'removed' as result;

commit;
