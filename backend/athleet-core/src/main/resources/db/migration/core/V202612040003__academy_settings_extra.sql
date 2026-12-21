-- Phase 5H: the remaining academy settings. Mobile app links, the social media switch, dashboard widgets and branding
-- colours (one row each per academy, created on first change), and versioned Terms & Conditions with who accepted them.

create table org_app_links (
    id              uuid primary key,
    version         bigint,
    created_at      timestamptz not null,
    updated_at      timestamptz not null,
    organization_id uuid        not null references organization (id),
    play_store_url  varchar(500),
    app_store_url   varchar(500),
    constraint uq_org_app_links_org unique (organization_id)
);

create table org_settings (
    id                   uuid primary key,
    version              bigint,
    created_at           timestamptz  not null,
    updated_at           timestamptz  not null,
    organization_id      uuid         not null references organization (id),
    social_media_handles boolean      not null,
    academy_widgets      varchar(200) not null,
    student_widgets      varchar(200) not null,
    theme                jsonb        not null,
    constraint uq_org_settings_org unique (organization_id)
);

create table terms_version (
    id              uuid primary key,
    version         bigint,
    created_at      timestamptz not null,
    updated_at      timestamptz not null,
    organization_id uuid        not null references organization (id),
    status          varchar(10) not null,
    version_no      integer,
    body            text        not null,
    published_at    timestamptz,
    published_by    uuid references app_user (id),
    constraint ck_terms_version_status check (status in ('DRAFT', 'PUBLISHED')),
    constraint ck_terms_version_published check ((status = 'DRAFT') = (version_no is null)
        and (status = 'DRAFT') = (published_at is null)),
    constraint uq_terms_version_no unique (organization_id, version_no)
);

create unique index uq_terms_version_draft on terms_version (organization_id) where status = 'DRAFT';
create index ix_terms_version_published_by on terms_version (published_by);

create table terms_acceptance (
    id               uuid primary key,
    version          bigint,
    created_at       timestamptz not null,
    updated_at       timestamptz not null,
    organization_id  uuid        not null references organization (id),
    terms_version_id uuid        not null references terms_version (id),
    user_id          uuid        not null references app_user (id),
    accepted_at      timestamptz not null,
    constraint uq_terms_acceptance unique (terms_version_id, user_id)
);

create index ix_terms_acceptance_org on terms_acceptance (organization_id);
create index ix_terms_acceptance_user on terms_acceptance (user_id);
