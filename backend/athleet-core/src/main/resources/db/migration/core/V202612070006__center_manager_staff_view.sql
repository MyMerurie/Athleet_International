-- Center Manager gets Staff: View (decision D5). Add, never lower; renamed roles are left alone.

insert into role_permission (role_id, module, access_level)
select r.id, 'STAFF', 'VIEW' from role r
where r.system_role = false and lower(r.name) = 'center manager' and r.role_type = 'CENTER'
  and not exists (select 1 from role_permission p where p.role_id = r.id and p.module = 'STAFF');

update role_permission set access_level = 'VIEW'
where module = 'STAFF' and access_level = 'NONE'
  and role_id in (select id from role
                  where system_role = false and lower(name) = 'center manager' and role_type = 'CENTER');
