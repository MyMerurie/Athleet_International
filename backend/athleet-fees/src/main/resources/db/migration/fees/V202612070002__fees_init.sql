-- Phase 6 Fees: settings/tax, fee plans, student assignments (EMI/sessions), invoices/sales orders, payments, cheques.

create sequence fee_number_seq start with 1 increment by 1;

create table fee_settings (
    id                       uuid primary key,
    version                  bigint,
    created_at               timestamptz    not null,
    updated_at               timestamptz    not null,
    organization_id          uuid           not null unique references organization (id),
    online_payments_enabled  boolean        not null default false,
    partial_payments_allowed boolean        not null default true,
    tax_enabled              boolean        not null default false,
    tax_name                 varchar(30)    not null default 'GST',
    tax_percent              numeric(5, 2)  not null default 0.00 check (tax_percent >= 0 and tax_percent <= 100),
    tax_inclusive            boolean        not null default false,
    gstin                    varchar(30),
    invoice_prefix           varchar(20)    not null default 'INV',
    receipt_prefix           varchar(20)    not null default 'RCPT',
    revenue_share_percent    numeric(5, 2)  not null default 0.00 check (revenue_share_percent >= 0 and revenue_share_percent <= 100)
);

create table fee_plan (
    id              uuid primary key,
    version         bigint,
    created_at      timestamptz    not null,
    updated_at      timestamptz    not null,
    organization_id uuid           not null references organization (id),
    name            varchar(150)   not null,
    description     varchar(500),
    billing_cycle   varchar(20)    not null,
    amount          numeric(12, 2) not null check (amount >= 0),
    session_count   integer        check (session_count is null or session_count > 0),
    currency        varchar(3)     not null,
    tax_applicable  boolean        not null default true,
    active          boolean        not null default true
);
create index ix_fee_plan_org on fee_plan (organization_id, active);

create table student_fee_assignment (
    id               uuid primary key,
    version          bigint,
    created_at       timestamptz    not null,
    updated_at       timestamptz    not null,
    organization_id  uuid           not null references organization (id),
    student_id       uuid           not null references student (id),
    center_id        uuid           not null references center (id),
    fee_plan_id      uuid           not null references fee_plan (id),
    start_date       date           not null,
    next_due_date    date           not null,
    total_sessions   integer        check (total_sessions is null or total_sessions > 0),
    used_sessions    integer        not null default 0 check (used_sessions >= 0),
    emi_installments integer        not null default 1 check (emi_installments >= 1 and emi_installments <= 24),
    custom_amount    numeric(12, 2) check (custom_amount is null or custom_amount >= 0),
    status           varchar(20)    not null
);
create index ix_student_fee_assign_org_student on student_fee_assignment (organization_id, student_id);
create index ix_student_fee_assign_org_center on student_fee_assignment (organization_id, center_id);

create table fee_invoice (
    id                uuid primary key,
    version           bigint,
    created_at        timestamptz    not null,
    updated_at        timestamptz    not null,
    organization_id   uuid           not null references organization (id),
    student_id        uuid           not null references student (id),
    center_id         uuid           not null references center (id),
    assignment_id     uuid           references student_fee_assignment (id),
    invoice_number    varchar(40)    not null,
    financial_year    varchar(10)    not null,
    order_type        varchar(20)    not null,
    description       varchar(300)   not null,
    base_amount       numeric(12, 2) not null check (base_amount >= 0),
    discount_amount   numeric(12, 2) not null default 0.00 check (discount_amount >= 0),
    tax_amount        numeric(12, 2) not null default 0.00 check (tax_amount >= 0),
    total_amount      numeric(12, 2) not null check (total_amount >= 0),
    paid_amount       numeric(12, 2) not null default 0.00 check (paid_amount >= 0),
    waived_amount     numeric(12, 2) not null default 0.00 check (waived_amount >= 0),
    due_date          date           not null,
    extended_due_date date,
    extension_reason  varchar(300),
    exemption_reason  varchar(300),
    write_off_reason  varchar(300),
    installment_no    integer        not null default 1,
    installment_total integer        not null default 1,
    status            varchar(20)    not null,
    constraint uq_fee_invoice_org_number unique (organization_id, invoice_number)
);
create index ix_fee_invoice_org_status_due on fee_invoice (organization_id, status, due_date);
create index ix_fee_invoice_org_student on fee_invoice (organization_id, student_id);
create index ix_fee_invoice_org_center on fee_invoice (organization_id, center_id);

create table fee_payment (
    id                  uuid primary key,
    version             bigint,
    created_at          timestamptz    not null,
    updated_at          timestamptz    not null,
    organization_id     uuid           not null references organization (id),
    invoice_id          uuid           not null references fee_invoice (id),
    student_id          uuid           not null references student (id),
    center_id           uuid           not null references center (id),
    receipt_number      varchar(40),
    amount              numeric(12, 2) not null check (amount > 0),
    payment_mode        varchar(20)    not null,
    status              varchar(20)    not null,
    idempotency_key     varchar(100),
    gateway_order_id    varchar(100),
    gateway_payment_id  varchar(100),
    payment_link_url    varchar(500),
    reference_no        varchar(100),
    paid_at             timestamptz,
    recorded_by_user_id uuid           references app_user (id),
    notes               varchar(500)
);
create unique index uq_fee_payment_org_idemp on fee_payment (organization_id, idempotency_key) where idempotency_key is not null;
create index ix_fee_payment_org_status on fee_payment (organization_id, status, paid_at desc);
create index ix_fee_payment_invoice on fee_payment (invoice_id);
create index ix_fee_payment_gateway_order on fee_payment (gateway_order_id) where gateway_order_id is not null;

create table fee_cheque (
    id              uuid primary key,
    version         bigint,
    created_at      timestamptz    not null,
    updated_at      timestamptz    not null,
    organization_id uuid           not null references organization (id),
    payment_id      uuid           not null references fee_payment (id),
    invoice_id      uuid           not null references fee_invoice (id),
    student_id      uuid           not null references student (id),
    center_id       uuid           not null references center (id),
    cheque_number   varchar(50)    not null,
    bank_name       varchar(120)   not null,
    branch_name     varchar(120),
    cheque_date     date           not null,
    amount          numeric(12, 2) not null check (amount > 0),
    status          varchar(20)    not null,
    cleared_at      timestamptz,
    bounce_reason   varchar(300)
);
create index ix_fee_cheque_org_status on fee_cheque (organization_id, status, cheque_date);
