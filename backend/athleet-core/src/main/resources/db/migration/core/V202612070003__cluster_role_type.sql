-- Cluster roles (decisions.md D1): head-office staff limited to an assigned set of classes, picked per person.

create table membership_center (
    membership_id uuid not null references membership (id) on delete cascade,
    center_id     uuid not null references center (id) on delete cascade,
    primary key (membership_id, center_id)
);

create index ix_membership_center_center on membership_center (center_id);

-- The default Cluster Manager role becomes the new CLUSTER type. Its members get no classes until head office assigns
-- them (decided), so until then they see no class data.
update role
set role_type = 'CLUSTER'
where role_type = 'HEAD_OFFICE'
  and system_role = false
  and lower(name) = 'cluster manager';
