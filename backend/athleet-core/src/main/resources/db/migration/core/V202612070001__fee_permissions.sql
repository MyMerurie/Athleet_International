-- Backfill FEES permission onto existing HEAD_OFFICE and CENTER roles matching their STUDENT access level.

insert into role_permission (role_id, module, access_level)
select r.id, 'FEES', p.access_level
from role r
join role_permission p on p.role_id = r.id and p.module = 'STUDENT' and p.access_level in ('VIEW', 'MANAGE')
where r.role_type in ('HEAD_OFFICE', 'CENTER')
  and not exists (select 1 from role_permission x where x.role_id = r.id and x.module = 'FEES');
