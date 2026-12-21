-- Phase 5F: competition / rank master, competition results and student ratings.

-- Competition levels of a sport, e.g. District, State, National.
create table competition_level (
    id              uuid primary key,
    version         bigint       not null,
    created_at      timestamptz  not null,
    updated_at      timestamptz  not null,
    organization_id uuid         not null references organization (id),
    sport           varchar(60)  not null,
    name            varchar(60)  not null,
    sort_order      integer      not null
);
create unique index ux_competition_level_name on competition_level (organization_id, lower(sport), lower(name));

-- The results a student can get in a sport, e.g. 1st, 2nd, Participation, with the points each is worth.
create table competition_rank (
    id              uuid primary key,
    version         bigint       not null,
    created_at      timestamptz  not null,
    updated_at      timestamptz  not null,
    organization_id uuid         not null references organization (id),
    sport           varchar(60)  not null,
    label           varchar(60)  not null,
    points          integer      not null,
    sort_order      integer      not null,
    constraint ck_competition_rank_points check (points between 0 and 1000)
);
create unique index ux_competition_rank_label on competition_rank (organization_id, lower(sport), lower(label));

-- One result of one student. It stays with the academy that recorded it, like attendance.
create table student_competition (
    id                 uuid primary key,
    version            bigint       not null,
    created_at         timestamptz  not null,
    updated_at         timestamptz  not null,
    organization_id    uuid         not null references organization (id),
    student_id         uuid         not null references student (id) on delete cascade,
    name               varchar(120) not null,
    level_id           uuid         not null references competition_level (id),
    rank_id            uuid         not null references competition_rank (id),
    competition_date   date         not null,
    venue              varchar(120),
    notes              varchar(1000),
    created_by_user_id uuid         not null references app_user (id)
);
create index ix_student_competition_student on student_competition (student_id, competition_date desc);
create index ix_student_competition_org on student_competition (organization_id);
create index ix_student_competition_level on student_competition (level_id);
create index ix_student_competition_rank on student_competition (rank_id);

-- What students are rated on, e.g. Technique, Attitude.
create table rating_category (
    id              uuid primary key,
    version         bigint       not null,
    created_at      timestamptz  not null,
    updated_at      timestamptz  not null,
    organization_id uuid         not null references organization (id),
    name            varchar(60)  not null,
    active          boolean      not null,
    sort_order      integer      not null
);
create unique index ux_rating_category_name on rating_category (organization_id, lower(name));

-- The academy's wording for 1 to 5 stars. Without rows the defaults apply.
create table rating_label (
    id              uuid primary key,
    version         bigint       not null,
    created_at      timestamptz  not null,
    updated_at      timestamptz  not null,
    organization_id uuid         not null references organization (id),
    stars           integer      not null,
    label           varchar(40)  not null,
    constraint ck_rating_label_stars check (stars between 1 and 5),
    constraint ux_rating_label unique (organization_id, stars)
);

-- Ratings are kept as history; the newest one of a category is the current one.
create table student_rating (
    id               uuid primary key,
    version          bigint       not null,
    created_at       timestamptz  not null,
    updated_at       timestamptz  not null,
    organization_id  uuid         not null references organization (id),
    student_id       uuid         not null references student (id) on delete cascade,
    category_id      uuid         not null references rating_category (id),
    stars            integer      not null,
    comment          varchar(500),
    rated_on         date         not null,
    rated_by_user_id uuid         not null references app_user (id),
    constraint ck_student_rating_stars check (stars between 1 and 5)
);
create index ix_student_rating_student on student_rating (student_id, category_id, rated_on desc, created_at desc);
create index ix_student_rating_org on student_rating (organization_id);
create index ix_student_rating_category on student_rating (category_id);
