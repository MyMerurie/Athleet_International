-- Coach gets Reports: View and Messaging: Manage (decision D4). Add, never lower; renamed roles are left alone.

insert into role_permission (role_id, module, access_level)
select r.id, m.module, m.access_level from role r
cross join (values ('REPORTS', 'VIEW'), ('MESSAGING', 'MANAGE')) as m(module, access_level)
where r.system_role = false and lower(r.name) = 'coach' and r.role_type = 'CENTER'
  and not exists (select 1 from role_permission p where p.role_id = r.id and p.module = m.module);

update role_permission set access_level = 'VIEW'
where module = 'REPORTS' and access_level = 'NONE'
  and role_id in (select id from role
                  where system_role = false and lower(name) = 'coach' and role_type = 'CENTER');

update role_permission set access_level = 'MANAGE'
where module = 'MESSAGING' and access_level <> 'MANAGE'
  and role_id in (select id from role
                  where system_role = false and lower(name) = 'coach' and role_type = 'CENTER');
