-- Manager gets Settings: View (decision D2). Add, never lower; renamed roles are left alone.

insert into role_permission (role_id, module, access_level)
select r.id, 'SETTINGS', 'VIEW' from role r
where r.system_role = false and lower(r.name) = 'manager' and r.role_type = 'HEAD_OFFICE'
  and not exists (select 1 from role_permission p where p.role_id = r.id and p.module = 'SETTINGS');

update role_permission set access_level = 'VIEW'
where module = 'SETTINGS' and access_level = 'NONE'
  and role_id in (select id from role
                  where system_role = false and lower(name) = 'manager' and role_type = 'HEAD_OFFICE');
