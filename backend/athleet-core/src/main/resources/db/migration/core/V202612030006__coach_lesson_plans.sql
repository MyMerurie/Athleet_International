-- Coaches write lesson plans for their own class, so the default Coach role gets Coaching Drills: Manage.
-- Drills, activity categories and drill pictures still need a head office role. A Coach role whose access was set to
-- anything other than the old default (View) is left as it is.
update role_permission p
set access_level = 'MANAGE'
from role r
where r.id = p.role_id
  and r.role_type = 'CENTER'
  and lower(r.name) = 'coach'
  and p.module = 'COACHING_DRILLS'
  and p.access_level = 'VIEW';
