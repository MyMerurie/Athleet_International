-- Phase 5E: lesson plans, built from coaching drills.

create table lesson_plan (
    id                 uuid primary key,
    version            bigint,
    created_at         timestamptz  not null,
    updated_at         timestamptz  not null,
    organization_id    uuid         not null references organization (id),
    -- null: an academy-wide plan, which only head office writes
    center_id          uuid references center (id),
    batch_id           uuid references batch (id) on delete set null,
    name               varchar(120) not null,
    plan_date          date,
    objective          varchar(1000),
    notes              varchar(2000),
    status             varchar(20)  not null check (status in ('DRAFT', 'PUBLISHED')),
    created_by_user_id uuid         not null references app_user (id),
    constraint ck_lesson_plan_batch_class check (batch_id is null or center_id is not null)
);

create index ix_lesson_plan_org_date on lesson_plan (organization_id, plan_date);
create index ix_lesson_plan_center on lesson_plan (center_id);
create index ix_lesson_plan_batch on lesson_plan (batch_id);

-- The drills of a plan, in order.
create table lesson_plan_item (
    plan_id          uuid    not null references lesson_plan (id) on delete cascade,
    sort_order       integer not null,
    item_id          uuid    not null,
    drill_id         uuid    not null references coaching_drill (id),
    duration_minutes integer not null check (duration_minutes between 1 and 480),
    notes            varchar(500),
    primary key (plan_id, sort_order)
);

create index ix_lesson_plan_item_drill on lesson_plan_item (drill_id);
